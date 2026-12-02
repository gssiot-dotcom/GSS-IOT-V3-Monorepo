/**
 * Browser-side Web Push helpers. Delivery requires a registered service worker, notification
 * permission and, on iPhone/iPad, the web app installed to the home screen (iOS 16.4+).
 */
export type PushSupport = "ios-install-required" | "supported" | "unsupported";

export class PushPermissionError extends Error {
  constructor(readonly permission: NotificationPermission) {
    super(`Notification permission is ${permission}.`);
  }
}

const SERVICE_WORKER_URL = "/sw.js";

export function detectPushSupport(win: Window = window): PushSupport {
  const nav = win.navigator;
  const isAppleMobile =
    /iPad|iPhone|iPod/.test(nav.userAgent) ||
    (nav.userAgent.includes("Macintosh") && nav.maxTouchPoints > 1);
  const standalone =
    win.matchMedia?.("(display-mode: standalone)").matches === true ||
    (nav as Navigator & { standalone?: boolean }).standalone === true;
  if (isAppleMobile && !standalone) return "ios-install-required";
  const capable = "serviceWorker" in nav && "PushManager" in win && "Notification" in win;
  if (!capable) return isAppleMobile ? "ios-install-required" : "unsupported";
  return "supported";
}

export type InAppBrowser = "facebook" | "instagram" | "kakaotalk" | "line" | "naver" | "webview";

/** In-app browsers (KakaoTalk, NAVER, LINE, …) and Android WebViews cannot receive Web Push. */
export function detectInAppBrowser(userAgent: string): InAppBrowser | null {
  if (/KAKAOTALK/i.test(userAgent)) return "kakaotalk";
  if (/NAVER\(inapp/i.test(userAgent)) return "naver";
  if (/\bLine\//i.test(userAgent)) return "line";
  if (/Instagram/i.test(userAgent)) return "instagram";
  if (/FBAN|FBAV/i.test(userAgent)) return "facebook";
  if (/Android/i.test(userAgent) && /; wv\)/.test(userAgent)) return "webview";
  return null;
}

/**
 * Deep link that reopens the current page in the system browser, when one exists: KakaoTalk
 * supports `openExternal` on both platforms and Android can hand any page to Chrome.
 */
export function externalBrowserUrl(
  browser: InAppBrowser,
  href: string,
  userAgent: string,
): string | null {
  if (browser === "kakaotalk") {
    return `kakaotalk://web/openExternal?url=${encodeURIComponent(href)}`;
  }
  if (/Android/i.test(userAgent)) {
    const url = new URL(href);
    return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;package=com.android.chrome;end`;
  }
  return null;
}

export function currentNotificationPermission(
  win: Window & { Notification?: typeof Notification } = window,
): NotificationPermission {
  return win.Notification ? win.Notification.permission : "default";
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  return navigator.serviceWorker.ready;
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  const registration = await registerPushServiceWorker();
  return registration.pushManager.getSubscription();
}

/** Converts the URL-safe base64 VAPID public key into the bytes PushManager expects. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return output;
}

export async function createPushSubscription(publicKey: string): Promise<PushSubscription> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new PushPermissionError(permission);
  const registration = await registerPushServiceWorker();
  const existing = await registration.pushManager.getSubscription();
  if (existing) return existing;
  return registration.pushManager.subscribe({
    applicationServerKey: urlBase64ToUint8Array(publicKey),
    userVisibleOnly: true,
  });
}

export function subscriptionRequestBody(subscription: PushSubscription, locale: string): string {
  const json = subscription.toJSON();
  return JSON.stringify({
    endpoint: json.endpoint ?? subscription.endpoint,
    keys: { auth: json.keys?.auth ?? "", p256dh: json.keys?.p256dh ?? "" },
    locale: locale === "en" ? "en" : "ko",
  });
}
