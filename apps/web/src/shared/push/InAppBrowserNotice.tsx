import { Alert, Button, Stack, Text } from "@mantine/core";
import { IconExternalLink } from "@tabler/icons-react";
import { useState } from "react";

import { t } from "../../app/i18n";
import { detectInAppBrowser, externalBrowserUrl } from "./web-push-client";

/**
 * Warns users who opened the site inside KakaoTalk or another in-app browser, where phone
 * notifications cannot work, and offers to reopen the page in the system browser.
 */
export function InAppBrowserNotice() {
  const [browser] = useState(() => detectInAppBrowser(window.navigator.userAgent));
  if (!browser) return null;
  const target = externalBrowserUrl(browser, window.location.href, window.navigator.userAgent);

  return (
    <Alert
      color="yellow"
      data-testid="in-app-browser-notice"
      mb="md"
      title={t("webPush.inAppTitle")}
      variant="light"
    >
      <Stack gap="xs">
        <Text size="sm">{t("webPush.inAppBody")}</Text>
        {target ? (
          <Button
            leftSection={<IconExternalLink size={16} />}
            onClick={() => {
              window.location.href = target;
            }}
            size="xs"
            variant="light"
          >
            {t("webPush.openExternal")}
          </Button>
        ) : null}
      </Stack>
    </Alert>
  );
}
