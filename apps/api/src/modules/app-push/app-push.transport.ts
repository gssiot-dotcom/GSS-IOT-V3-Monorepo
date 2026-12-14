export const APP_PUSH_TRANSPORT = Symbol("APP_PUSH_TRANSPORT");

/** Android notification channel the Smart Guard app creates for alarm notifications. */
export const APP_PUSH_ALARM_CHANNEL_ID = "alarms";

export interface ExpoPushMessage {
  body: string;
  channelId: string;
  data: Record<string, string>;
  priority: "high";
  sound: "default";
  title: string;
  to: string;
  ttl: number;
}

/** One push ticket per message, in request order (Expo push API `data` array). */
export type ExpoPushTicket =
  | { id: string; status: "ok" }
  | { details?: { error?: string }; message?: string; status: "error" };

/** Thin boundary around the Expo push API so tests never contact the real service. */
export interface AppPushTransport {
  send(messages: ExpoPushMessage[]): Promise<ExpoPushTicket[]>;
}

const EXPO_PUSH_SEND_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_PUSH_TIMEOUT_MS = 10_000;

export class ExpoPushHttpError extends Error {
  constructor(readonly statusCode: number) {
    super(`Expo push service responded with HTTP ${statusCode}.`);
  }
}

export class ExpoPushHttpTransport implements AppPushTransport {
  async send(messages: ExpoPushMessage[]): Promise<ExpoPushTicket[]> {
    const response = await fetch(EXPO_PUSH_SEND_URL, {
      body: JSON.stringify(messages),
      headers: {
        accept: "application/json",
        "accept-encoding": "gzip, deflate",
        "content-type": "application/json",
      },
      method: "POST",
      signal: AbortSignal.timeout(EXPO_PUSH_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new ExpoPushHttpError(response.status);
    }
    const body = (await response.json()) as { data?: unknown };
    if (!Array.isArray(body.data) || body.data.length !== messages.length) {
      throw new Error("Expo push service returned an unexpected ticket list.");
    }
    return body.data as ExpoPushTicket[];
  }
}
