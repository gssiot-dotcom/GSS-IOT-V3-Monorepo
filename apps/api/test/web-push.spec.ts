import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../src/prisma/prisma.service";
import {
  buildAlarmPushMessage,
  normalizeWebPushLocale,
  readAlarmPushInput,
} from "../src/modules/web-push/web-push-message";
import { WebPushService } from "../src/modules/web-push/web-push.service";
import type { WebPushTransport } from "../src/modules/web-push/web-push.transport";

const alarm = {
  alarmEventId: "event-1",
  building: "Tower 101",
  current: 1,
  node: "236",
  required: 1,
  severity: "danger",
};

function fakePrisma(subscriptions: Array<{ endpoint: string; id: string; locale: string }>) {
  const webPushSubscription = {
    deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    findMany: vi
      .fn()
      .mockResolvedValue(
        subscriptions.map((item) => ({ ...item, auth: "auth-key", p256dh: "p256dh-key" })),
      ),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    upsert: vi.fn().mockResolvedValue({}),
  };
  return { prisma: { webPushSubscription } as unknown as PrismaService, webPushSubscription };
}

describe("web push alarm message", () => {
  it("renders Korean by default and English when the device subscribed in English", () => {
    expect(buildAlarmPushMessage(alarm, "ko")).toEqual({
      body: "위험 경보가 발생했습니다 (1/1회). 눌러서 확인하세요.",
      tag: "alarm-event-1",
      title: "[위험] Tower 101 · 노드 236",
      url: "/company/alarms/event-1",
    });
    expect(buildAlarmPushMessage({ ...alarm, severity: "WARNING" }, "en").title).toBe(
      "[Warning] Tower 101 · Node 236",
    );
    expect(normalizeWebPushLocale("en")).toBe("en");
    expect(normalizeWebPushLocale("fr")).toBe("ko");
  });

  it("reads only complete alarm template snapshots", () => {
    const snapshot = {
      key: "alarm.policy.triggered.v1",
      params: { building: "Tower 101", current: 1, node: "236", required: 1, severity: "danger" },
    };
    expect(readAlarmPushInput("event-1", snapshot)).toEqual(alarm);
    expect(readAlarmPushInput("event-1", { params: { building: "Tower 101" } })).toBeNull();
    expect(readAlarmPushInput("event-1", null)).toBeNull();
  });
});

describe("WebPushService", () => {
  it("delivers to every device, removes gone subscriptions and counts failures", async () => {
    const { prisma, webPushSubscription } = fakePrisma([
      { endpoint: "https://push.example/ok", id: "sub-ok", locale: "ko" },
      { endpoint: "https://push.example/gone", id: "sub-gone", locale: "ko" },
      { endpoint: "https://push.example/error", id: "sub-error", locale: "en" },
    ]);
    const send = vi.fn<WebPushTransport["send"]>(async (target) => {
      if (target.endpoint.endsWith("/gone"))
        throw Object.assign(new Error("gone"), { statusCode: 410 });
      if (target.endpoint.endsWith("/error"))
        throw Object.assign(new Error("boom"), { statusCode: 500 });
      return { statusCode: 201 };
    });
    const service = new WebPushService(prisma, { send }, "public-key");

    const summary = await service.sendAlarm("user-1", alarm);

    expect(summary).toEqual({ configured: true, delivered: 1, devices: 3, failed: 1, removed: 1 });
    expect(send).toHaveBeenCalledTimes(3);
    const englishPayload = JSON.parse(
      send.mock.calls.find(([target]) => target.endpoint.endsWith("/error"))![1],
    );
    expect(englishPayload.title).toBe("[Danger] Tower 101 · Node 236");
    expect(webPushSubscription.deleteMany).toHaveBeenCalledWith({ where: { id: "sub-gone" } });
    expect(webPushSubscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ failureCount: { increment: 1 } }),
        where: { id: "sub-error" },
      }),
    );
  });

  it("does nothing when Web Push is not configured", async () => {
    const { prisma } = fakePrisma([
      { endpoint: "https://push.example/ok", id: "sub-ok", locale: "ko" },
    ]);
    const service = new WebPushService(prisma, null, null);

    expect(service.config()).toEqual({ enabled: false, publicKey: null });
    expect(await service.sendAlarm("user-1", alarm)).toEqual({
      configured: false,
      delivered: 0,
      devices: 1,
      failed: 0,
      removed: 0,
    });
  });

  it("upserts a device by endpoint for the current user with a normalized locale", async () => {
    const { prisma, webPushSubscription } = fakePrisma([]);
    const service = new WebPushService(prisma, { send: vi.fn() }, "public-key");

    await service.subscribe(
      "user-2",
      {
        endpoint: "https://push.example/device",
        keys: { auth: "a", p256dh: "p" },
        locale: "en",
      },
      "x".repeat(600),
    );

    const call = webPushSubscription.upsert.mock.calls[0]![0];
    expect(call.where).toEqual({ endpoint: "https://push.example/device" });
    expect(call.update).toMatchObject({ companyUserId: "user-2", failureCount: 0, locale: "en" });
    expect(call.update.userAgent).toHaveLength(512);
  });
});
