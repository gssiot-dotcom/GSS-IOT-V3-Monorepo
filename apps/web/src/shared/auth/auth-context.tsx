import type { AuthContext, AuthSession } from "@gss-iot/contracts";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import * as authApi from "./auth-api";
import { queryIdentityKey } from "../query/query-keys";

type AuthStatus = "anonymous" | "authenticated" | "loading" | "session-expired";

interface AuthContextValue {
  login: (context: AuthContext, email: string, password: string) => Promise<AuthSession>;
  logout: () => Promise<void>;
  session?: AuthSession;
  status: AuthStatus;
}

const AuthContextValue = createContext<AuthContextValue | undefined>(undefined);
/**
 * Only the non-sensitive context name is kept on the device; credentials stay in HttpOnly
 * cookies. It lives in localStorage so reopening the installed app (which starts at "/") can
 * restore the 30-day refresh session instead of asking for a new login. A context written to
 * sessionStorage by earlier releases is still honoured once and then migrated.
 */
const storageKey = "gss-iot-v3-auth-context";
/** Remembers which login type to preselect; survives logout and contains no credentials. */
export const lastLoginContextStorageKey = "gss-iot-v3-last-login-context";

function parseStoredContext(raw: string | null): AuthContext | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as { context?: unknown };
    if (parsed.context === "gss-admin" || parsed.context === "company-user") return parsed.context;
  } catch {
    // Ignore malformed client-side state and force a clean login.
  }
  return undefined;
}

function readStorage(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function readStoredContext(): AuthContext | undefined {
  if (typeof window === "undefined") return undefined;

  if (window.location.pathname.startsWith("/admin")) return "gss-admin";
  if (window.location.pathname.startsWith("/company")) return "company-user";

  const context =
    parseStoredContext(readStorage(window.localStorage, storageKey)) ??
    parseStoredContext(readStorage(window.sessionStorage, storageKey));
  if (context) return context;

  clearStoredContext();
  return undefined;
}

function writeStoredContext(context: AuthContext): void {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify({ context }));
    window.localStorage.setItem(lastLoginContextStorageKey, JSON.stringify({ context }));
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // Storage can be unavailable in private browsing; the session then lasts for this view.
  }
}

function clearStoredContext(): void {
  try {
    window.localStorage.removeItem(storageKey);
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

/** The login type used last on this device, used to preselect the login form. */
export function readLastLoginContext(): AuthContext | undefined {
  if (typeof window === "undefined") return undefined;
  return parseStoredContext(readStorage(window.localStorage, lastLoginContextStorageKey));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<AuthSession>();
  const identityRef = useRef<string | undefined>(undefined);
  const [status, setStatus] = useState<AuthStatus>(() =>
    readStoredContext() ? "loading" : "anonymous",
  );

  useEffect(() => {
    const context = readStoredContext();
    if (!context) {
      setStatus("anonymous");
      return;
    }

    let cancelled = false;
    authApi
      .getCurrentSession(context)
      .then((restoredSession) => {
        if (cancelled) return;
        queryClient.clear();
        if (!restoredSession.user.isActive) {
          identityRef.current = undefined;
          clearStoredContext();
          setSession(undefined);
          setStatus("session-expired");
          return;
        }
        identityRef.current = queryIdentityKey(restoredSession);
        setSession(restoredSession);
        writeStoredContext(restoredSession.context);
        setStatus("authenticated");
      })
      .catch(() => {
        if (cancelled) return;
        queryClient.clear();
        identityRef.current = undefined;
        clearStoredContext();
        setSession(undefined);
        setStatus("session-expired");
      });

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  useEffect(() => {
    const refreshed = (event: Event) => {
      const nextSession = (event as CustomEvent<AuthSession>).detail;
      if (!nextSession) return;
      if (!nextSession.user.isActive) {
        clearStoredContext();
        setSession(undefined);
        identityRef.current = undefined;
        queryClient.clear();
        setStatus("session-expired");
        return;
      }
      const nextIdentity = queryIdentityKey(nextSession);
      if (identityRef.current && identityRef.current !== nextIdentity) queryClient.clear();
      identityRef.current = nextIdentity;
      setSession(nextSession);
      writeStoredContext(nextSession.context);
      setStatus("authenticated");
    };
    const expired = () => {
      clearStoredContext();
      setSession(undefined);
      identityRef.current = undefined;
      queryClient.clear();
      setStatus("session-expired");
    };
    window.addEventListener(authApi.authSessionRefreshedEvent, refreshed);
    window.addEventListener(authApi.authSessionExpiredEvent, expired);
    return () => {
      window.removeEventListener(authApi.authSessionRefreshedEvent, refreshed);
      window.removeEventListener(authApi.authSessionExpiredEvent, expired);
    };
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      login: async (context, email, password) => {
        setStatus("loading");
        setSession(undefined);
        identityRef.current = undefined;
        queryClient.clear();
        try {
          const nextSession = await authApi.login(context, email, password);
          identityRef.current = queryIdentityKey(nextSession);
          setSession(nextSession);
          writeStoredContext(nextSession.context);
          setStatus("authenticated");
          return nextSession;
        } catch (error) {
          clearStoredContext();
          setStatus("anonymous");
          throw error;
        }
      },
      logout: async () => {
        const hadSession = Boolean(session);
        setStatus("loading");
        setSession(undefined);
        identityRef.current = undefined;
        queryClient.clear();
        try {
          if (hadSession) {
            await authApi.logout();
          }
        } finally {
          clearStoredContext();
          setSession(undefined);
          setStatus("anonymous");
        }
      },
      session,
      status,
    }),
    [queryClient, session, status],
  );

  return <AuthContextValue.Provider value={value}>{children}</AuthContextValue.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContextValue);
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return value;
}
