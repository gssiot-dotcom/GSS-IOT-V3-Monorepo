import type { AuthSession } from "@gss-iot/contracts";
import { MantineProvider } from "@mantine/core";
import { gssTheme } from "@gss-iot/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { t } from "../app/i18n";
import { cleanup, render, screen, within } from "./render";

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

describe("phone notification settings", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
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
