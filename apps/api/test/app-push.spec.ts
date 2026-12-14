import { describe, expect, it, vi } from "vitest";

import { AppPushService } from "../src/modules/app-push/app-push.service";
import type {
  AppPushTransport,
  ExpoPushMessage,
  ExpoPushTicket,
} from "../src/modules/app-push/app-push.transport";
import { EXPO_PUSH_TOKEN_PATTERN } from "../src/modules/app-push/dto/app-push.dto";
import type { PrismaService } from "../src/prisma/prisma.service";

const alarm = {
  alarmEventId: "event-1",
  building: "Tower 101",
  current: 1,
  node: "236",
  required: 1,
  severity: "danger",
};

function fakePrisma(devices: Array<{ id: string; locale: string; token: string }>) {
  const appPushDevice = {
    deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    findMany: vi.fn().mockResolvedValue(devices),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    upsert: vi.fn().mockResolvedValue({}),
  };
  return { appPushDevice, prisma: { appPushDevice } as unknown as PrismaService };
}

function fakeTransport(reply: (messages: ExpoPushMessage[]) => ExpoPushTicket[] | Error) {
  const sent: ExpoPushMessage[][] = [];
  const transport: AppPushTransport = {
    send: async (messages) => {
      sent.push(messages);
      const result = reply(messages);
      if (result instanceof Error) throw result;
      return result;
    },
  };
  return { sent, transport };
}

describe("app push service", () => {
  it("accepts only Expo push tokens", () => {
    expect(EXPO_PUSH_TOKEN_PATTERN.test("ExponentPushToken[abc-123_XYZ]")).toBe(true);
    expect(EXPO_PUSH_TOKEN_PATTERN.test("ExpoPushToken[abc]")).toBe(true);
    expect(EXPO_PUSH_TOKEN_PATTERN.test("fcm-device-token")).toBe(false);
    expect(EXPO_PUSH_TOKEN_PATTERN.test("ExponentPushToken[]")).toBe(false);
  });

  it("sends localized high-priority alarm messages on the alarms channel", async () => {
    const { prisma, appPushDevice } = fakePrisma([
      { id: "d1", locale: "ko", token: "ExponentPushToken[ko]" },
      { id: "d2", locale: "en", token: "ExponentPushToken[en]" },
    ]);
    const { sent, transport } = fakeTransport((messages) =>
      messages.map((_, index) => ({ id: `ticket-${index}`, status: "ok" as const })),
    );
    const service = new AppPushService(prisma, transport);

    await expect(service.sendAlarm("user-1", alarm)).resolves.toEqual({
      configured: true,
      delivered: 2,
      devices: 2,
      failed: 0,
      removed: 0,
    });
    expect(sent).toHaveLength(1);
    expect(sent[0]![0]).toEqual({
      body: "위험 경보가 발생했습니다 (1/1회). 눌러서 확인하세요.",
      channelId: "alarms",
      data: { tag: "alarm-event-1", url: "/company/alarms/event-1" },
      priority: "high",
      sound: "default",
      title: "[위험] Tower 101 · 노드 236",
      to: "ExponentPushToken[ko]",
      ttl: 3600,
    });
    expect(sent[0]![1]).toMatchObject({ title: "[Danger] Tower 101 · Node 236" });
    expect(appPushDevice.updateMany).toHaveBeenCalledTimes(2);
  });

  it("drops unregistered installations and counts other ticket errors as failures", async () => {
    const { prisma, appPushDevice } = fakePrisma([
      { id: "gone", locale: "ko", token: "ExponentPushToken[gone]" },
      { id: "busy", locale: "ko", token: "ExponentPushToken[busy]" },
    ]);
    const { transport } = fakeTransport(() => [
      { details: { error: "DeviceNotRegistered" }, status: "error" },
      { details: { error: "MessageRateExceeded" }, status: "error" },
    ]);
    const service = new AppPushService(prisma, transport);

    await expect(service.sendTest("user-1")).resolves.toMatchObject({
      delivered: 0,
      failed: 1,
      removed: 1,
    });
    expect(appPushDevice.deleteMany).toHaveBeenCalledWith({ where: { id: "gone" } });
    expect(appPushDevice.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["busy"] } } }),
    );
  });

  it("never throws when the push service is unreachable or disabled", async () => {
    const { prisma } = fakePrisma([{ id: "d1", locale: "ko", token: "ExponentPushToken[a]" }]);
    const { transport } = fakeTransport(() => new Error("network down"));
    await expect(new AppPushService(prisma, transport).sendAlarm("user-1", alarm)).resolves.toEqual(
      { configured: true, delivered: 0, devices: 1, failed: 1, removed: 0 },
    );

    const disabled = new AppPushService(prisma, null);
    expect(disabled.config()).toEqual({ enabled: false });
    await expect(disabled.sendAlarm("user-1", alarm)).resolves.toMatchObject({
      configured: false,
      delivered: 0,
    });
  });

  it("moves a re-registered token to the current user", async () => {
    const { prisma, appPushDevice } = fakePrisma([]);
    const service = new AppPushService(prisma, null);
    await service.register("user-2", {
      appVersion: "1.0.5",
      locale: "en",
      platform: "android",
      token: "ExponentPushToken[x]",
    });
    expect(appPushDevice.upsert).toHaveBeenCalledWith({
      create: expect.objectContaining({ companyUserId: "user-2", token: "ExponentPushToken[x]" }),
      update: expect.objectContaining({ companyUserId: "user-2", locale: "en" }),
      where: { token: "ExponentPushToken[x]" },
    });
  });
});
