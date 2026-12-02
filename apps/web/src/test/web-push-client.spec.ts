import { describe, expect, it } from "vitest";

import {
  currentNotificationPermission,
  detectInAppBrowser,
  detectPushSupport,
  externalBrowserUrl,
  subscriptionRequestBody,
  urlBase64ToUint8Array,
} from "../shared/push/web-push-client";

const kakaoAndroid =
  "Mozilla/5.0 (Linux; Android 15; SM-S928N Build/AP3A; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 KAKAOTALK/25.1.0 (INAPP)";
const kakaoIos =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 KAKAOTALK 25.1.0";
const naverAndroid =
  "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.10.1)";
const chromeAndroid =
  "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const safariIphone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1";

describe("in-app browser handling", () => {
  it("detects KakaoTalk, NAVER and Android WebViews but not real browsers", () => {
    expect(detectInAppBrowser(kakaoAndroid)).toBe("kakaotalk");
    expect(detectInAppBrowser(kakaoIos)).toBe("kakaotalk");
    expect(detectInAppBrowser(naverAndroid)).toBe("naver");
    expect(
      detectInAppBrowser("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/130.0"),
    ).toBe("webview");
    expect(detectInAppBrowser(chromeAndroid)).toBeNull();
    expect(detectInAppBrowser(safariIphone)).toBeNull();
  });

  it("builds external-browser links for KakaoTalk and Android only", () => {
    const href = "https://infogssiot.com/login?next=%2Fcompany";
    expect(externalBrowserUrl("kakaotalk", href, kakaoIos)).toBe(
      `kakaotalk://web/openExternal?url=${encodeURIComponent(href)}`,
    );
    expect(externalBrowserUrl("naver", href, naverAndroid)).toBe(
      "intent://infogssiot.com/login?next=%2Fcompany#Intent;scheme=https;package=com.android.chrome;end",
    );
    expect(externalBrowserUrl("instagram", href, safariIphone)).toBeNull();
  });
});

function fakeWindow(options: {
  capable?: boolean;
  maxTouchPoints?: number;
  standalone?: boolean;
  userAgent: string;
}): Window {
  const navigator = {
    maxTouchPoints: options.maxTouchPoints ?? 0,
    standalone: options.standalone,
    userAgent: options.userAgent,
    ...(options.capable ? { serviceWorker: {} } : {}),
  };
  return {
    matchMedia: () => ({ matches: options.standalone === true }),
    navigator,
    ...(options.capable ? { Notification: { permission: "granted" }, PushManager: {} } : {}),
  } as unknown as Window;
}

describe("web push client helpers", () => {
  it("decodes URL-safe base64 VAPID keys", () => {
    expect(Array.from(urlBase64ToUint8Array("AQID_-8"))).toEqual([1, 2, 3, 255, 239]);
  });

  it("requires a home-screen install on iPhone and supports capable Android browsers", () => {
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1";
    const android = "Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile Safari/537.36";

    expect(detectPushSupport(fakeWindow({ capable: true, userAgent: iphone }))).toBe(
      "ios-install-required",
    );
    expect(
      detectPushSupport(fakeWindow({ capable: true, standalone: true, userAgent: iphone })),
    ).toBe("supported");
    expect(detectPushSupport(fakeWindow({ capable: true, userAgent: android }))).toBe("supported");
    expect(detectPushSupport(fakeWindow({ capable: false, userAgent: android }))).toBe(
      "unsupported",
    );
  });

  it("reads notification permission only when the API exists", () => {
    expect(currentNotificationPermission(fakeWindow({ capable: true, userAgent: "Chrome" }))).toBe(
      "granted",
    );
    expect(currentNotificationPermission(fakeWindow({ capable: false, userAgent: "Chrome" }))).toBe(
      "default",
    );
  });

  it("serializes the subscription with keys and a supported locale", () => {
    const subscription = {
      endpoint: "https://push.example/device",
      toJSON: () => ({
        endpoint: "https://push.example/device",
        keys: { auth: "auth-key", p256dh: "p256dh-key" },
      }),
    } as unknown as PushSubscription;

    expect(JSON.parse(subscriptionRequestBody(subscription, "en"))).toEqual({
      endpoint: "https://push.example/device",
      keys: { auth: "auth-key", p256dh: "p256dh-key" },
      locale: "en",
    });
    expect(JSON.parse(subscriptionRequestBody(subscription, "fr")).locale).toBe("ko");
  });
});
