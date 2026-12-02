import type { AuthSession } from "@gss-iot/contracts";
import { MantineProvider } from "@mantine/core";
import { gssTheme } from "@gss-iot/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { t } from "../app/i18n";
import { cleanup, fireEvent, render, screen, waitFor, within } from "./render";

const storageKey = "gss-iot-v3-auth-context";

const companySession: AuthSession = {
  context: "company-user",
  user: {
    companyId: "company-1",
    email: "manager@example.com",
    id: "user-manager",
    isActive: true,
    isSuperAdmin: false,
    name: "Manager",
    permissions: ["notifications.view"],
  },
};

const adminSession: AuthSession = {
  context: "gss-admin",
  user: {
    email: "admin@example.com",
    id: "admin-1",
    isActive: true,
    isSuperAdmin: false,
    name: "Admin",
    permissions: ["notifications.view"],
  },
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status: 200,
  });
}

function mockFetch(
  session: AuthSession,
  pushConfig: { enabled: boolean; publicKey: string | null },
) {
  const basePath = session.context === "gss-admin" ? "/admin" : "/company";
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (
      url.pathname === `/auth/${session.context === "gss-admin" ? "gss" : "company"}/me` ||
      url.pathname === "/auth/refresh"
    ) {
      return jsonResponse(session);
    }
    if (url.pathname === `${basePath}/notifications`) {
      return jsonResponse({ items: [], page: 1, pageSize: 50, total: 0 });
    }
    if (url.pathname === `${basePath}/notifications/unread-count`) {
      return jsonResponse({ unreadCount: 0 });
    }
    if (url.pathname === "/company/notifications/web-push") {
      return jsonResponse(pushConfig);
    }
    return jsonResponse({});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderNotifications(session: AuthSession) {
  window.sessionStorage.setItem(storageKey, JSON.stringify({ context: session.context }));
  const basePath = session.context === "gss-admin" ? "/admin" : "/company";
  window.history.pushState({}, "", `${basePath}/notifications`);
  return render(
    <MantineProvider theme={gssTheme}>
      <App />
    </MantineProvider>,
    { router: false },
  );
}

function renderPath(session: AuthSession, path: string) {
  window.sessionStorage.setItem(storageKey, JSON.stringify({ context: session.context }));
  window.history.pushState({}, "", path);
  return render(
    <MantineProvider theme={gssTheme}>
      <App />
    </MantineProvider>,
    { router: false },
  );
}

function stubPushEnvironment(
  subscription: PushSubscription | null,
  permission: NotificationPermission = "default",
) {
  const registration = {
    pushManager: { getSubscription: vi.fn().mockResolvedValue(subscription) },
  };
  Object.defineProperty(window.navigator, "serviceWorker", {
    configurable: true,
    value: {
      ready: Promise.resolve(registration),
      register: vi.fn().mockResolvedValue(registration),
    },
  });
  vi.stubGlobal("PushManager", function PushManager() {});
  vi.stubGlobal("Notification", {
    permission,
    requestPermission: vi.fn().mockResolvedValue(permission),
  });
}

describe("phone notification settings", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.removeItem("gss-iot.web-push-prompt.dismissed-at.v1");
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window.navigator, "serviceWorker");
    Reflect.deleteProperty(window.navigator, "userAgent");
  });

  it("explains when the server has not configured Web Push", async () => {
    mockFetch(companySession, { enabled: false, publicKey: null });
    renderNotifications(companySession);

    const card = await screen.findByTestId("web-push-settings");
    expect(await within(card).findByText(t("webPush.serverDisabled"))).toBeTruthy();
    expect(
      within(card)
        .getByRole("button", { name: t("webPush.enable") })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("tells the user when this browser cannot receive phone notifications", async () => {
    mockFetch(companySession, { enabled: true, publicKey: "BPublicKey" });
    renderNotifications(companySession);

    const card = await screen.findByTestId("web-push-settings");
    expect(await within(card).findByText(t("webPush.unsupported"))).toBeTruthy();
    expect(within(card).getByText(t("webPush.statusOff"))).toBeTruthy();
  });

  it("asks KakaoTalk users to reopen the login page in their browser", async () => {
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 KAKAOTALK 25.1.0",
    });
    mockFetch(companySession, { enabled: true, publicKey: "BPublicKey" });
    window.history.pushState({}, "", "/login");
    render(
      <MantineProvider theme={gssTheme}>
        <App />
      </MantineProvider>,
      { router: false },
    );

    const notice = await screen.findByTestId("in-app-browser-notice");
    expect(within(notice).getByText(t("webPush.inAppBody"))).toBeTruthy();
    expect(within(notice).getByRole("button", { name: t("webPush.openExternal") })).toBeTruthy();
  });

  it("reminds a capable company device without a subscription until dismissed", async () => {
    stubPushEnvironment(null);
    const fetchMock = mockFetch(companySession, { enabled: true, publicKey: "BPublicKey" });
    renderPath(companySession, "/company/welcome");

    const prompt = await screen.findByTestId("web-push-prompt");
    expect(within(prompt).getByText(t("webPush.promptBody"))).toBeTruthy();
    fireEvent.click(within(prompt).getByRole("button", { name: t("webPush.promptDismiss") }));
    await waitFor(() => expect(screen.queryByTestId("web-push-prompt")).toBeNull());
    expect(window.localStorage.getItem("gss-iot.web-push-prompt.dismissed-at.v1")).toBeTruthy();
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes("/web-push/subscriptions")),
    ).toBe(false);
  });

  it("re-registers an existing device subscription for the signed-in user", async () => {
    stubPushEnvironment(
      {
        endpoint: "https://push.example/device",
        toJSON: () => ({
          endpoint: "https://push.example/device",
          keys: { auth: "auth-key", p256dh: "p256dh-key" },
        }),
      } as unknown as PushSubscription,
      "granted",
    );
    const fetchMock = mockFetch(companySession, { enabled: true, publicKey: "BPublicKey" });
    renderPath(companySession, "/company/welcome");

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.find(([input]) =>
          String(input).endsWith("/company/notifications/web-push/subscriptions"),
        ),
      ).toBeTruthy(),
    );
    const [, init] = fetchMock.mock.calls.find(([input]) =>
      String(input).endsWith("/company/notifications/web-push/subscriptions"),
    )!;
    expect((init as RequestInit).method).toBe("POST");
    expect(JSON.parse(String((init as RequestInit).body))).toMatchObject({
      endpoint: "https://push.example/device",
      keys: { auth: "auth-key", p256dh: "p256dh-key" },
    });
    expect(screen.queryByTestId("web-push-prompt")).toBeNull();
  });

  it("does not show device settings in the GSS Admin portal", async () => {
    const fetchMock = mockFetch(adminSession, { enabled: true, publicKey: "BPublicKey" });
    renderNotifications(adminSession);

    expect(await screen.findByText(t("alarms.markAllRead"))).toBeTruthy();
    expect(screen.queryByTestId("web-push-settings")).toBeNull();
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes("/notifications/web-push")),
    ).toBe(false);
  });
});
