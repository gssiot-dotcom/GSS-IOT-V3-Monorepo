/**
 * Server-rendered Web Push copy. Push messages are displayed by the operating system while the
 * web application may be closed, so the API renders them using the locale the device stored
 * when it subscribed. Korean is the product default.
 */
export type WebPushLocale = "en" | "ko";

export interface AlarmPushInput {
  alarmEventId: string;
  building: string;
  current: number;
  node: string;
  required: number;
  severity: string;
}

export interface WebPushMessage {
  body: string;
  tag: string;
  title: string;
  url: string;
}

const severityLabels: Record<WebPushLocale, Record<string, string>> = {
  en: { caution: "Caution", danger: "Danger", warning: "Warning" },
  ko: { caution: "주의", danger: "위험", warning: "경고" },
};

const copy: Record<
  WebPushLocale,
  { body: (severity: string, current: number, required: number) => string; node: string }
> = {
  en: {
    body: (severity, current, required) =>
      `${severity} alarm occurred (${current}/${required}). Tap to review.`,
    node: "Node",
  },
  ko: {
    body: (severity, current, required) =>
      `${severity} 경보가 발생했습니다 (${current}/${required}회). 눌러서 확인하세요.`,
    node: "노드",
  },
};

const testCopy: Record<WebPushLocale, { body: string; title: string }> = {
  en: {
    body: "Phone notifications are connected to this device.",
    title: "[Test] GSS IoT phone notification",
  },
  ko: {
    body: "이 기기로 휴대폰 알림이 정상적으로 연결되었습니다.",
    title: "[테스트] GSS IoT 휴대폰 알림",
  },
};

export function buildTestPushMessage(locale: WebPushLocale): WebPushMessage {
  return { ...testCopy[locale], tag: "web-push-test", url: "/company/notifications" };
}

export function normalizeWebPushLocale(value: unknown): WebPushLocale {
  return value === "en" ? "en" : "ko";
}

export function buildAlarmPushMessage(
  input: AlarmPushInput,
  locale: WebPushLocale,
): WebPushMessage {
  const severityKey = input.severity.toLowerCase();
  const severity = severityLabels[locale][severityKey] ?? input.severity;
  const text = copy[locale];
  return {
    body: text.body(severity, input.current, input.required),
    tag: `alarm-${input.alarmEventId}`,
    title: `[${severity}] ${input.building} · ${text.node} ${input.node}`,
    url: `/company/alarms/${input.alarmEventId}`,
  };
}

/** Reads the notification template snapshot written by alarm dispatch; null when malformed. */
export function readAlarmPushInput(
  alarmEventId: string,
  templateSnapshot: unknown,
): AlarmPushInput | null {
  if (!templateSnapshot || typeof templateSnapshot !== "object") return null;
  const params = (templateSnapshot as { params?: unknown }).params;
  if (!params || typeof params !== "object") return null;
  const { building, current, node, required, severity } = params as Record<string, unknown>;
  if (
    typeof building !== "string" ||
    typeof node !== "string" ||
    typeof severity !== "string" ||
    typeof current !== "number" ||
    typeof required !== "number"
  ) {
    return null;
  }
  return { alarmEventId, building, current, node, required, severity };
}
