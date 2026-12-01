import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadApiEnv } from "@gss-iot/config";
import { AlarmChannel, AlarmSeverity, AlarmTargetType } from "@prisma/client";
import { hash } from "bcrypt";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { AppModule } from "../../src/app.module";
import { configureApiApp } from "../../src/bootstrap";
import { MonitoringService } from "../../src/modules/monitoring/monitoring.service";
import {
  WEB_PUSH_PUBLIC_KEY,
  WEB_PUSH_TRANSPORT,
} from "../../src/modules/web-push/web-push.transport";
import type {
  WebPushTarget,
  WebPushTransport,
} from "../../src/modules/web-push/web-push.transport";
import { PrismaService } from "../../src/prisma/prisma.service";

type Server = Parameters<typeof request>[0];

describe("web push alarm notifications e2e", () => {
  const sent: Array<{ payload: Record<string, unknown>; target: WebPushTarget }> = [];
  const goneEndpoints = new Set<string>();
  const transport: WebPushTransport = {
    send: async (target, payload) => {
      if (goneEndpoints.has(target.endpoint)) {
        throw Object.assign(new Error("subscription gone"), { statusCode: 410 });
      }
      sent.push({ payload: JSON.parse(payload) as Record<string, unknown>, target });
      return { statusCode: 201 };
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
      .overrideProvider(WEB_PUSH_TRANSPORT)
      .useValue(transport)
      .overrideProvider(WEB_PUSH_PUBLIC_KEY)
      .useValue("test-vapid-public-key")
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
    goneEndpoints.clear();
    await prisma.webPushSubscription.deleteMany();
  });

  it("exposes the public key and manages device subscriptions for the current user", async () => {
    const config = await request(server)
      .get("/company/notifications/web-push")
      .set("Cookie", companyToken)
      .expect(200);
    expect(config.body).toEqual({ enabled: true, publicKey: "test-vapid-public-key" });

    await subscribe(companyToken, "https://push.example/device-1", "en").expect(201);
    await subscribe(companyToken, "https://push.example/device-1", "ko").expect(201);
    const stored = await prisma.webPushSubscription.findMany();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ companyUserId, locale: "ko" });

    const test = await request(server)
      .post("/company/notifications/web-push/test")
      .set("Cookie", companyToken)
      .set("x-csrf-token", csrf)
      .expect(201);
    expect(test.body).toMatchObject({ configured: true, delivered: 1, devices: 1 });
    expect(sent[0]!.payload).toMatchObject({
      title: "[테스트] GSS IoT 휴대폰 알림",
      url: "/company/notifications",
    });

    await request(server)
      .delete("/company/notifications/web-push/subscriptions")
      .set("Cookie", companyToken)
      .set("x-csrf-token", csrf)
      .send({ endpoint: "https://push.example/device-1" })
      .expect(200, { removed: 1 });
    expect(await prisma.webPushSubscription.count()).toBe(0);
  });

  it("rejects invalid subscriptions, missing permission and the GSS context", async () => {
    await subscribe(companyToken, "http://push.example/not-https").expect(400);
    await request(server)
      .post("/company/notifications/web-push/subscriptions")
      .set("Cookie", companyToken)
      .set("x-csrf-token", csrf)
      .send({ endpoint: "https://push.example/device", keys: { auth: "a" } })
      .expect(400);
    await subscribe(viewerToken, "https://push.example/viewer").expect(403);
    await request(server)
      .get("/company/notifications/web-push")
      .set("Cookie", gssToken)
      .expect((response) => expect([401, 403]).toContain(response.status));
    expect(await prisma.webPushSubscription.count()).toBe(0);
  });

  it("pushes a triggered alarm notification to every subscribed device and drops gone ones", async () => {
    await subscribe(companyToken, "https://push.example/phone", "ko").expect(201);
    await subscribe(companyToken, "https://push.example/old-phone", "ko").expect(201);
    goneEndpoints.add("https://push.example/old-phone");

    await sendDanger();
    const notification = await waitForNotification();
    await waitUntil(async () => (await prisma.webPushSubscription.count()) === 1);

    expect(sent).toHaveLength(1);
    expect(sent[0]!.target.endpoint).toBe("https://push.example/phone");
    expect(sent[0]!.payload).toEqual({
      body: "위험 경보가 발생했습니다 (1/1회). 눌러서 확인하세요.",
      tag: `alarm-${notification.alarmEventId}`,
      title: "[위험] Push Tower · 노드 A-PUSH-001",
      url: `/company/alarms/${notification.alarmEventId}`,
    });
    const logs = await prisma.alarmDeliveryLog.findMany({
      where: { channel: AlarmChannel.WEB_PUSH, notificationId: notification.id },
    });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ providerKey: "web_push", status: "SENT" });
    expect(logs[0]!.sanitizedResponseMetadata).toEqual({ delivered: 1, failed: 0, removed: 1 });
  });

  function subscribe(cookie: string, endpoint: string, locale: "en" | "ko" = "ko") {
    return request(server)
      .post("/company/notifications/web-push/subscriptions")
      .set("Cookie", cookie)
      .set("x-csrf-token", csrf)
      .send({ endpoint, keys: { auth: "auth-key", p256dh: "p256dh-key" }, locale });
  }

  async function sendDanger() {
    messageSequence += 1;
    const before = await prisma.sensorReading.count();
    monitoring.simulateSensorMessage(`${base}/GATE_ANG/GW-PUSH-0001`, {
      angle_x: 5,
      angle_y: 0,
      doorNum: "A-PUSH-001",
      msgId: `push-${messageSequence}`,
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
      return notification !== null && sent.length + goneEndpoints.size > 0;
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
    const gssRole = await prisma.gssRole.create({ data: { key: "push-gss", name: "Push GSS" } });
    await prisma.gssAdminUser.create({
      data: { email: "push-gss@example.com", name: "Push GSS", passwordHash, roleId: gssRole.id },
    });
    const company = await prisma.company.create({ data: { name: "Push Company" } });
    const ownerRole = await prisma.companyRole.create({
      data: {
        isCompanyOwnerRole: true,
        key: "push-owner",
        name: "Push Owner",
        permissions: {
          createMany: { data: permissions.map((permission) => ({ permissionId: permission.id })) },
        },
      },
    });
    const viewerRole = await prisma.companyRole.create({
      data: { key: "push-viewer", name: "Push Viewer" },
    });
    const area = await prisma.constructionArea.create({
      data: { companyId: company.id, name: "Push Site" },
    });
    const building = await prisma.constructionBuilding.create({
      data: { areaId: area.id, companyId: company.id, title: "Push Tower" },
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
      data: { gatewayType: "NODES_GATEWAY", serialNumber: "GW-PUSH-0001" },
    });
    const node = await prisma.node.create({
      data: { nodeTypeId: nodeType.id, number: "A-PUSH-001" },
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
        email: "push-owner@example.com",
        name: "Push Owner",
        passwordHash,
        roleId: ownerRole.id,
      },
    });
    companyUserId = companyUser.id;
    await prisma.companyUser.create({
      data: {
        companyId: company.id,
        email: "push-viewer@example.com",
        name: "Push Viewer",
        passwordHash,
        roleId: viewerRole.id,
      },
    });
    await prisma.companyUserBuildingAccess.create({
      data: { buildingId: building.id, companyUserId },
    });
    const position = await prisma.companyPosition.create({
      data: { companyId: company.id, key: "push_site_director", name: "Push Site Director" },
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
    companyToken = await login("/auth/company/login", "push-owner@example.com");
    viewerToken = await login("/auth/company/login", "push-viewer@example.com");
    gssToken = await login("/auth/gss/login", "push-gss@example.com");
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
