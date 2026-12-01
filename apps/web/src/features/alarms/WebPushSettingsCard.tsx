import { Alert, Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { IconBell, IconBellOff, IconDeviceMobile, IconSend } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { t, useI18n } from "../../app/i18n";
import { apiRequest } from "../../shared/api/api-client";
import { useAuth } from "../../shared/auth/auth-context";
import {
  createPushSubscription,
  currentNotificationPermission,
  currentPushSubscription,
  detectPushSupport,
  PushPermissionError,
  subscriptionRequestBody,
} from "../../shared/push/web-push-client";
import { useApiQuery } from "../../shared/query/api-query";
import { portalQueryKey } from "../../shared/query/query-keys";

const configPath = "/company/notifications/web-push";
const subscriptionsPath = "/company/notifications/web-push/subscriptions";

interface WebPushConfig {
  enabled: boolean;
  publicKey: string | null;
}

type Feedback = { message: string; tone: "error" | "success" } | null;

/** Device-level opt-in for phone alarm notifications in the Company portal. */
export function WebPushSettingsCard() {
  const { session } = useAuth();
  const { locale } = useI18n();
  const [support] = useState(() => detectPushSupport());
  const [permission, setPermission] = useState(() => currentNotificationPermission());
  const [subscription, setSubscription] = useState<PushSubscription | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const configQuery = useApiQuery<WebPushConfig>(
    session,
    session
      ? portalQueryKey(session, "notifications", "web-push")
      : ["company", "anonymous", "web-push"],
    configPath,
  );
  const config = configQuery.data;

  useEffect(() => {
    if (support !== "supported") {
      setSubscription(null);
      return;
    }
    let active = true;
    currentPushSubscription()
      .then((current) => {
        if (active) setSubscription(current);
      })
      .catch(() => {
        if (active) setSubscription(null);
      });
    return () => {
      active = false;
    };
  }, [support]);

  // An existing browser subscription is re-registered for the signed-in user so a shared
  // device always notifies whoever is currently logged in.
  useEffect(() => {
    if (!session || !config?.enabled || !subscription) return;
    void apiRequest(session, subscriptionsPath, {
      body: subscriptionRequestBody(subscription, locale),
      method: "POST",
    }).catch(() => undefined);
  }, [config?.enabled, locale, session, subscription]);

  const run = async (action: () => Promise<Feedback>) => {
    if (!session || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      setFeedback(await action());
    } catch (error) {
      setPermission(currentNotificationPermission());
      setFeedback({
        message: t(
          error instanceof PushPermissionError ? "webPush.permissionDenied" : "webPush.error",
        ),
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const enable = () =>
    run(async () => {
      if (!config?.publicKey) return { message: t("webPush.serverDisabled"), tone: "error" };
      const created = await createPushSubscription(config.publicKey);
      await apiRequest(session!, subscriptionsPath, {
        body: subscriptionRequestBody(created, locale),
        method: "POST",
      });
      setPermission(currentNotificationPermission());
      setSubscription(created);
      return { message: t("webPush.enabledFeedback"), tone: "success" };
    });

  const disable = () =>
    run(async () => {
      if (subscription) {
        await apiRequest(session!, subscriptionsPath, {
          body: JSON.stringify({ endpoint: subscription.endpoint }),
          method: "DELETE",
        });
        await subscription.unsubscribe();
      }
      setSubscription(null);
      return { message: t("webPush.disabledFeedback"), tone: "success" };
    });

  const sendTest = () =>
    run(async () => {
      const result = await apiRequest<{ delivered: number }>(session!, `${configPath}/test`, {
        method: "POST",
      });
      return result.delivered > 0
        ? { message: t("webPush.testSent"), tone: "success" }
        : { message: t("webPush.testNotDelivered"), tone: "error" };
    });

  const subscribed = Boolean(subscription);
  const blockedReason =
    configQuery.isError || (config && !config.enabled)
      ? t("webPush.serverDisabled")
      : support === "ios-install-required"
        ? t("webPush.iosInstall")
        : support === "unsupported"
          ? t("webPush.unsupported")
          : permission === "denied"
            ? t("webPush.permissionDenied")
            : null;

  return (
    <Paper data-testid="web-push-settings" p="md" radius="md" withBorder>
      <Stack gap="sm">
        <Group justify="space-between" wrap="wrap">
          <Group gap="xs">
            <IconDeviceMobile aria-hidden size={20} />
            <Text fw={600}>{t("webPush.title")}</Text>
          </Group>
          <Badge color={subscribed ? "teal" : "gray"} variant="light">
            {t(subscribed ? "webPush.statusOn" : "webPush.statusOff")}
          </Badge>
        </Group>
        <Text c="dimmed" size="sm">
          {t("webPush.description")}
        </Text>
        {blockedReason ? (
          <Alert color="yellow" variant="light">
            {blockedReason}
          </Alert>
        ) : null}
        {feedback ? (
          <Alert color={feedback.tone === "success" ? "teal" : "red"} role="status" variant="light">
            {feedback.message}
          </Alert>
        ) : null}
        <Group gap="xs">
          {subscribed ? (
            <>
              <Button
                leftSection={<IconSend size={16} />}
                loading={busy}
                onClick={() => void sendTest()}
                variant="light"
              >
                {t("webPush.test")}
              </Button>
              <Button
                color="gray"
                disabled={busy}
                leftSection={<IconBellOff size={16} />}
                onClick={() => void disable()}
                variant="default"
              >
                {t("webPush.disable")}
              </Button>
            </>
          ) : (
            <Button
              disabled={Boolean(blockedReason) || !config || subscription === undefined}
              leftSection={<IconBell size={16} />}
              loading={busy}
              onClick={() => void enable()}
            >
              {t("webPush.enable")}
            </Button>
          )}
        </Group>
      </Stack>
    </Paper>
  );
}
