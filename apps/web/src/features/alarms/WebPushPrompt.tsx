import { Alert, Button, Group, Text } from "@mantine/core";
import { IconBell } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { t, useI18n } from "../../app/i18n";
import { apiRequest } from "../../shared/api/api-client";
import { useAuth } from "../../shared/auth/auth-context";
import {
  currentNotificationPermission,
  currentPushSubscription,
  detectInAppBrowser,
  detectPushSupport,
  subscriptionRequestBody,
} from "../../shared/push/web-push-client";
import { useApiQuery } from "../../shared/query/api-query";
import { portalQueryKey } from "../../shared/query/query-keys";

const notificationsPath = "/company/notifications";
const dismissedStorageKey = "gss-iot.web-push-prompt.dismissed-at.v1";
const dismissForMs = 3 * 24 * 60 * 60 * 1000;

function recentlyDismissed(): boolean {
  try {
    const value = Number(window.localStorage.getItem(dismissedStorageKey));
    return Number.isFinite(value) && value > 0 && Date.now() - value < dismissForMs;
  } catch {
    return false;
  }
}

/**
 * Company-shell companion to the notification settings card:
 * - re-binds an existing device subscription to whoever is signed in each time the app opens,
 *   so a browser-rotated or shared device keeps notifying the current user;
 * - reminds users on capable devices without a subscription to enable phone notifications.
 */
export function WebPushPrompt() {
  const { session } = useAuth();
  const { locale } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const [support] = useState(() =>
    detectInAppBrowser(window.navigator.userAgent) ? "unsupported" : detectPushSupport(),
  );
  const [subscribed, setSubscribed] = useState<boolean | undefined>(undefined);
  const [dismissed, setDismissed] = useState(recentlyDismissed);
  const syncedIdentity = useRef<string | null>(null);
  const configQuery = useApiQuery<{ enabled: boolean; publicKey: string | null }>(
    session,
    session
      ? portalQueryKey(session, "notifications", "web-push")
      : ["company", "anonymous", "web-push"],
    "/company/notifications/web-push",
  );
  const enabled = configQuery.data?.enabled === true;

  // Re-check on navigation so enabling on the settings page hides the reminder immediately.
  useEffect(() => {
    if (!session || !enabled || support !== "supported") {
      setSubscribed(false);
      return;
    }
    let active = true;
    currentPushSubscription()
      .then(async (subscription) => {
        if (!active) return;
        setSubscribed(Boolean(subscription));
        const identity = `${session.user.id}:${locale}`;
        if (
          subscription &&
          currentNotificationPermission() === "granted" &&
          syncedIdentity.current !== identity
        ) {
          syncedIdentity.current = identity;
          await apiRequest(session, `${notificationsPath}/web-push/subscriptions`, {
            body: subscriptionRequestBody(subscription, locale),
            method: "POST",
          });
        }
      })
      .catch(() => {
        if (active) setSubscribed(false);
      });
    return () => {
      active = false;
    };
  }, [enabled, locale, location.pathname, session, support]);

  const visible =
    enabled &&
    !dismissed &&
    subscribed === false &&
    support !== "unsupported" &&
    currentNotificationPermission() !== "denied" &&
    location.pathname !== notificationsPath;
  if (!visible) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(dismissedStorageKey, String(Date.now()));
    } catch {
      // Storage may be unavailable in private browsing; hiding for this view is enough.
    }
    setDismissed(true);
  };

  return (
    <Alert
      color="gss"
      data-testid="web-push-prompt"
      icon={<IconBell size={18} />}
      mb="md"
      variant="light"
    >
      <Group gap="sm" justify="space-between" wrap="wrap">
        <Text size="sm">
          {t(support === "ios-install-required" ? "webPush.promptIos" : "webPush.promptBody")}
        </Text>
        <Group gap="xs">
          <Button onClick={() => void navigate(notificationsPath)} size="xs">
            {t("webPush.promptAction")}
          </Button>
          <Button color="gray" onClick={dismiss} size="xs" variant="subtle">
            {t("webPush.promptDismiss")}
          </Button>
        </Group>
      </Group>
    </Alert>
  );
}
