import type { AuthSession } from "@gss-iot/contracts";
import { MantineProvider } from "@mantine/core";
import { gssTheme } from "@gss-iot/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { t } from "../app/i18n";
import { cleanup, render, screen, waitFor } from "./render";

const storageKey = "gss-iot-v3-auth-context";
const lastLoginKey = "gss-iot-v3-last-login-context";

const companySession: AuthSession = {
  context: "company-user",
  user: {
    companyId: "company-1",
    email: "manager@example.com",
    id: "user-manager",
    isActive: true,
    isSuperAdmin: false,
    name: "Manager",
    permissions: ["dashboard.view"],
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status,
  });
}

function mockFetch(options: { sessionValid: boolean }) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/auth/company/me" || url.pathname === "/auth/refresh") {
      return options.sessionValid
        ? jsonResponse(companySession)
        : jsonResponse({ message: "Unauthorized" }, 401);
    }
    return jsonResponse({});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderLogin() {
  window.history.pushState({}, "", "/login");
  return render(
    <MantineProvider theme={gssTheme}>
      <App />
    </MantineProvider>,
    { router: false },
  );
}

describe("auto login", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it("restores a persisted session when the installed app opens at the login page", async () => {
    window.localStorage.setItem(storageKey, JSON.stringify({ context: "company-user" }));
    mockFetch({ sessionValid: true });
    renderLogin();

    await waitFor(() => expect(window.location.pathname).toBe("/company/dashboard"));
    expect(screen.queryByRole("button", { name: t("auth.login") })).toBeNull();
  });

  it("migrates a context written to sessionStorage by an earlier release", async () => {
    window.sessionStorage.setItem(storageKey, JSON.stringify({ context: "company-user" }));
    mockFetch({ sessionValid: true });
    renderLogin();

    await waitFor(() => expect(window.location.pathname).toBe("/company/dashboard"));
    expect(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}")).toEqual({
      context: "company-user",
    });
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();
  });

  it("shows the login form and forgets the context when the saved session expired", async () => {
    window.localStorage.setItem(storageKey, JSON.stringify({ context: "company-user" }));
    window.localStorage.setItem(lastLoginKey, JSON.stringify({ context: "company-user" }));
    mockFetch({ sessionValid: false });
    renderLogin();

    expect(await screen.findByRole("button", { name: t("auth.login") })).toBeTruthy();
    expect(window.location.pathname).toBe("/login");
    expect(window.localStorage.getItem(storageKey)).toBeNull();
    expect(window.localStorage.getItem(lastLoginKey)).not.toBeNull();
  });

  it("preselects the login type used last on this device", async () => {
    window.localStorage.setItem(lastLoginKey, JSON.stringify({ context: "company-user" }));
    mockFetch({ sessionValid: false });
    renderLogin();

    const company = await screen.findByRole("radio", { name: t("auth.company") });
    expect((company as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: t("auth.gss") }) as HTMLInputElement).checked).toBe(
      false,
    );
  });
});
