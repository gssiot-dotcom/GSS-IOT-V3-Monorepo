import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadApiEnv } from "@gss-iot/config";
import { AlarmChannel, AlarmSeverity, AlarmTargetType } from "@prisma/client";
import { hash } from "bcrypt";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { AppModule } from "../../src/app.module";
import { configureApiApp } from "../../src/bootstrap";
import { APP_PUSH_TRANSPORT } from "../../src/modules/app-push/app-push.transport";
import type {
  AppPushTransport,
  ExpoPushMessage,
  ExpoPushTicket,
} from "../../src/modules/app-push/app-push.transport";
import { MonitoringService } from "../../src/modules/monitoring/monitoring.service";
import { PrismaService } from "../../src/prisma/prisma.service";

type Server = Parameters<typeof request>[0];

describe("native app push alarm notifications e2e", () => {
  const sent: ExpoPushMessage[] = [];
  const unregisteredTokens = new Set<string>();
  const transport: AppPushTransport = {
    send: async (messages) => {
      sent.push(...messages);
      return messages.map((message): ExpoPushTicket =>
        unregisteredTokens.has(message.to)
          ? { details: { error: "DeviceNotRegistered" }, status: "error" }
          : { id: `ticket-${sent.length}`, status: "ok" },
      );
    },
  };
  let app: INestApplication;
  let server: Server;
  let prisma: PrismaService;
  let monitoring: MonitoringService;
  let companyUserId: string;
  let companyToken: string;
  let viewerToken: string;
  let gssToken: string;
  let messageSequence = 0;
  const base = process.env.MQTT_TOPIC_BASE ?? "GSSIOT/test";
  const csrf = "test-csrf-token";

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(APP_PUSH_TRANSPORT)
      .useValue(transport)
      .compile();
    app = moduleRef.createNestApplication();
    configureApiApp(app, loadApiEnv());
    await app.init();
    server = app.getHttpServer() as Server;
    prisma = app.get(PrismaService);
    monitoring = app.get(MonitoringService);
    await seedFixture();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(async () => {
    sent.length = 0;
    unregisteredTokens.clear();
    await prisma.appPushDevice.deleteMany();
  });

  it("registers, tests and unregisters the installed app for the current user", async () => {
    await request(server)
      .get("/company/notifications/app-push")
      .set("Cookie", companyToken)
      .expect(200, { enabled: true });

    await register(companyToken, "ExponentPushToken[phone-1]", "en").expect(201);
    await register(companyToken, "ExponentPushToken[phone-1]", "ko").expect(201);
    const stored = await prisma.appPushDevice.findMany();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      appVersion: "1.0.5",
      companyUserId,
      locale: "ko",
      platform: "android",
    });

    const test = await request(server)
      .post("/company/notifications/app-push/test")
      .set("Cookie", companyToken)
      .set("x-csrf-token", csrf)
      .expect(201);
    expect(test.body).toMatchObject({ configured: true, delivered: 1, devices: 1 });
    expect(sent[0]).toMatchObject({
      channelId: "alarms",
      data: { url: "/company/notifications" },
      priority: "high",
      title: "[테스트] GSS IoT 휴대폰 알림",
      to: "ExponentPushToken[phone-1]",
    });

    await request(server)
      .delete("/company/notifications/app-push/devices")
      .set("Cookie", companyToken)
      .set("x-csrf-token", csrf)
      .send({ token: "ExponentPushToken[phone-1]" })
      .expect(200, { removed: 1 });
    expect(await prisma.appPushDevice.count()).toBe(0);
  });

  it("rejects invalid tokens, missing permission and the GSS context", async () => {
    await register(companyToken, "not-an-expo-token").expect(400);
    await request(server)
      .post("/company/notifications/app-push/devices")
      .set("Cookie", companyToken)
      .set("x-csrf-token", csrf)
      .send({ platform: "windows", token: "ExponentPushToken[x]" })
      .expect(400);
    await register(viewerToken, "ExponentPushToken[viewer]").expect(403);
    await request(server)
      .get("/company/notifications/app-push")
      .set("Cookie", gssToken)
      .expect((response) => expect([401, 403]).toContain(response.status));
    expect(await prisma.appPushDevice.count()).toBe(0);
  });

  it("pushes a triggered alarm notification to the app and drops unregistered installations", async () => {
    await register(companyToken, "ExponentPushToken[phone]").expect(201);
    await register(companyToken, "ExponentPushToken[old-phone]").expect(201);
    unregisteredTokens.add("ExponentPushToken[old-phone]");

    await sendDanger();
    const notification = await waitForNotification();
    await waitUntil(async () => (await prisma.appPushDevice.count()) === 1);

    const delivered = sent.find((message) => message.to === "ExponentPushToken[phone]");
    expect(delivered).toEqual({
      body: "위험 경보가 발생했습니다 (1/1회). 눌러서 확인하세요.",
      channelId: "alarms",
      data: {
        tag: `alarm-${notification.alarmEventId}`,
        url: `/company/alarms/${notification.alarmEventId}`,
      },
      priority: "high",
      sound: "default",
      title: "[위험] App Tower · 노드 A-APP-001",
      to: "ExponentPushToken[phone]",
      ttl: 3600,
    });
    const logs = await prisma.alarmDeliveryLog.findMany({
      where: { channel: AlarmChannel.WEB_PUSH, notificationId: notification.id },
    });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ providerKey: "expo_push", status: "SENT" });
    expect(logs[0]!.sanitizedResponseMetadata).toEqual({ delivered: 1, failed: 0, removed: 1 });
  });

  function register(cookie: string, token: string, locale: "en" | "ko" = "ko") {
    return request(server)
      .post("/company/notifications/app-push/devices")
      .set("Cookie", cookie)
      .set("x-csrf-token", csrf)
      .send({ appVersion: "1.0.5", locale, platform: "android", token });
  }

  async function sendDanger() {
    messageSequence += 1;
    const before = await prisma.sensorReading.count();
    monitoring.simulateSensorMessage(`${base}/GATE_ANG/GW-APP-0001`, {
      angle_x: 5,
      angle_y: 0,
      doorNum: "A-APP-001",
      msgId: `app-${messageSequence}`,
    });
    await waitUntil(async () => (await prisma.sensorReading.count()) > before);
  }

  async function waitForNotification() {
    let notification: { alarmEventId: string; id: string } | null = null;
    await waitUntil(async () => {
      notification = await prisma.alarmNotification.findFirst({
        select: { alarmEventId: true, id: true },
        where: { recipientUserId: companyUserId, status: "SENT" },
      });
      return notification !== null && sent.length > 0;
    });
    await waitUntil(async () =>
      Boolean(
        await prisma.alarmDeliveryLog.count({
          where: { channel: AlarmChannel.WEB_PUSH, notificationId: notification!.id },
        }),
      ),
    );
    return notification!;
  }

  async function waitUntil(predicate: () => Promise<boolean>) {
    for (let index = 0; index < 150; index += 1) {
      if (await predicate()) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error("Condition was not reached in time.");
  }

  async function seedFixture() {
    const permissionKeys = ["notifications.view", "alarms.view"];
    await prisma.permission.createMany({
      data: permissionKeys.map((key) => {
        const [module, action] = key.split(".") as [string, string];
        return { action, key, module, scopeType: "BOTH" };
      }),
    });
    const permissions = await prisma.permission.findMany();
    const passwordHash = await hash("test-password", 12);
    const gssRole = await prisma.gssRole.create({ data: { key: "app-gss", name: "App GSS" } });
    await prisma.gssAdminUser.create({
      data: { email: "app-gss@example.com", name: "App GSS", passwordHash, roleId: gssRole.id },
    });
    const company = await prisma.company.create({ data: { name: "App Company" } });
    const ownerRole = await prisma.companyRole.create({
      data: {
        isCompanyOwnerRole: true,
        key: "app-owner",
        name: "App Owner",
        permissions: {
          createMany: { data: permissions.map((permission) => ({ permissionId: permission.id })) },
        },
      },
    });
    const viewerRole = await prisma.companyRole.create({
      data: { key: "app-viewer", name: "App Viewer" },
    });
    const area = await prisma.constructionArea.create({
      data: { companyId: company.id, name: "App Site" },
    });
    const building = await prisma.constructionBuilding.create({
      data: { areaId: area.id, companyId: company.id, title: "App Tower" },
    });
    const nodeType = await prisma.nodeType.create({
      data: {
        displayName: "Angle Node",
        imageAssetKey: "angle-node.png",
        key: "angle_node",
        numericCode: 1,
      },
    });
    const gateway = await prisma.gateway.create({
      data: { gatewayType: "NODES_GATEWAY", serialNumber: "GW-APP-0001" },
    });
    const node = await prisma.node.create({
      data: { nodeTypeId: nodeType.id, number: "A-APP-001" },
    });
    await Promise.all([
      prisma.companyDeviceAssignment.create({
        data: { companyId: company.id, gatewayId: gateway.id },
      }),
      prisma.companyDeviceAssignment.create({ data: { companyId: company.id, nodeId: node.id } }),
      prisma.gatewayBuildingAssignment.create({
        data: { buildingId: building.id, gatewayId: gateway.id },
      }),
      prisma.nodeGatewayAssignment.create({ data: { gatewayId: gateway.id, nodeId: node.id } }),
      prisma.buildingAlarmLevelConfiguration.create({
        data: {
          buildingId: building.id,
          cautionThreshold: 1,
          companyId: company.id,
          dangerThreshold: 4,
          enabled: true,
          nodeTypeId: nodeType.id,
          updatedByType: "SYSTEM",
          version: 1,
          warningThreshold: 2,
        },
      }),
    ]);
    const companyUser = await prisma.companyUser.create({
      data: {
        companyId: company.id,
        email: "app-owner@example.com",
        name: "App Owner",
        passwordHash,
        roleId: ownerRole.id,
      },
    });
    companyUserId = companyUser.id;
    await prisma.companyUser.create({
      data: {
        companyId: company.id,
        email: "app-viewer@example.com",
        name: "App Viewer",
        passwordHash,
        roleId: viewerRole.id,
      },
    });
    await prisma.companyUserBuildingAccess.create({
      data: { buildingId: building.id, companyUserId },
    });
    const position = await prisma.companyPosition.create({
      data: { companyId: company.id, key: "app_site_director", name: "App Site Director" },
    });
    await prisma.companyUserPositionAssignment.create({
      data: { buildingId: building.id, companyUserId, positionId: position.id },
    });
    const rule = await prisma.alarmRule.create({
      data: {
        areaId: area.id,
        buildingId: building.id,
        companyId: company.id,
        createdByType: "SYSTEM",
        nodeTypeId: nodeType.id,
        severity: AlarmSeverity.DANGER,
        updatedByType: "SYSTEM",
      },
    });
    await prisma.alarmRecipientPolicy.create({
      data: {
        channel: AlarmChannel.IN_APP,
        channelKey: "in_app",
        countIntervalSeconds: 0,
        createdByType: "SYSTEM",
        positionId: position.id,
        requiredOccurrenceCount: 1,
        ruleId: rule.id,
        targetKey: `position:${position.id}`,
        targetType: AlarmTargetType.POSITION,
        updatedByType: "SYSTEM",
      },
    });
    companyToken = await login("/auth/company/login", "app-owner@example.com");
    viewerToken = await login("/auth/company/login", "app-viewer@example.com");
    gssToken = await login("/auth/gss/login", "app-gss@example.com");
  }

  async function login(path: string, email: string): Promise<string> {
    const response = await request(server)
      .post(path)
      .set("Cookie", `gss_csrf=${csrf}`)
      .set("x-csrf-token", csrf)
      .send({ email, password: "test-password" })
      .expect(201);
    const setCookies = response.headers["set-cookie"];
    const cookieValues = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
    return [`gss_csrf=${csrf}`, ...cookieValues.map((cookie) => cookie.split(";")[0])].join("; ");
  }
});
