import { sendNotification } from "web-push";

export const WEB_PUSH_TRANSPORT = Symbol("WEB_PUSH_TRANSPORT");
export const WEB_PUSH_PUBLIC_KEY = Symbol("WEB_PUSH_PUBLIC_KEY");

export interface WebPushTarget {
  endpoint: string;
  keys: { auth: string; p256dh: string };
}

export interface WebPushSendResult {
  statusCode: number;
}

/** Thin boundary around the push protocol so tests never contact real push services. */
export interface WebPushTransport {
  send(target: WebPushTarget, payload: string): Promise<WebPushSendResult>;
}

export interface VapidDetails {
  privateKey: string;
  publicKey: string;
  subject: string;
}

const PUSH_TTL_SECONDS = 60 * 60;
const PUSH_TIMEOUT_MS = 10_000;

export class WebPushLibraryTransport implements WebPushTransport {
  constructor(private readonly vapid: VapidDetails) {}

  async send(target: WebPushTarget, payload: string): Promise<WebPushSendResult> {
    const result = await sendNotification(target, payload, {
      TTL: PUSH_TTL_SECONDS,
      timeout: PUSH_TIMEOUT_MS,
      urgency: "high",
      vapidDetails: this.vapid,
    });
    return { statusCode: result.statusCode };
  }
}

/** Status code carried by push-service rejections (web-push throws WebPushError). */
export function pushErrorStatusCode(error: unknown): number | null {
  if (error && typeof error === "object" && "statusCode" in error) {
    const statusCode = (error as { statusCode: unknown }).statusCode;
    return typeof statusCode === "number" ? statusCode : null;
  }
  return null;
}
