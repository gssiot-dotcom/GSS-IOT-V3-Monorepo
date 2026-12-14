import type { AddressInfo } from "node:net";

import type { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { loadApiEnv } from "@gss-iot/config";
import { hash } from "bcrypt";
import { io as connectSocket } from "socket.io-client";
import type { Socket } from "socket.io-client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AppModule } from "../../src/app.module";
import { configureApiApp } from "../../src/bootstrap";
import { MonitoringService } from "../../src/modules/monitoring/monitoring.service";
import { NodeOfflineEvaluatorService } from "../../src/modules/monitoring/node-offline-evaluator.service";
import { PrismaService } from "../../src/prisma/prisma.service";

describe("Phase 6 monitoring and realtime e2e", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let monitoring: MonitoringService;
  let offlineEvaluator: NodeOfflineEvaluatorService;
  let jwt: JwtService;
  let serverUrl: string;
  let allowedBuildingId: string;
  let otherBuildingId: string;
  let foreignBuildingId: string;
  let doorNodeId: string;
  let angleNodeId: string;
  let gangformNodeId: string;
  let angleNodeTypeId: string;
  let scopedToken: string;
  let viewOnlyToken: string;
  let noScopeToken: string;
  let foreignToken: string;
  let gssToken: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication();
    configureApiApp(app, loadApiEnv());
    await app.init();
    await app.listen(0);
    const address = app.getHttpServer().address() as AddressInfo;
    serverUrl = `http://127.0.0.1:${address.port}`;
    prisma = app.get(PrismaService);
    monitoring = app.get(MonitoringService);
    offlineEvaluator = app.get(NodeOfflineEvaluatorService);
    jwt = app.get(JwtService);

    await prisma.reportExport.deleteMany();
    await prisma.reportJob.deleteMany();
    await prisma.alarmDeliveryLog.deleteMany();
    await prisma.alarmNotification.deleteMany();
    await prisma.alarmPolicyTrigger.deleteMany();
    await prisma.alarmCounterState.deleteMany();
    await prisma.alarmEvent.deleteMany();
    await prisma.alarmRecipientPolicy.deleteMany();
    await prisma.alarmRule.deleteMany();
    await prisma.latestNodeState.deleteMany();
    await prisma.sensorReading.deleteMany();
    await prisma.gatewayFaultFilterAppliedState.deleteMany();
    await prisma.gatewayFaultFilterDesiredState.deleteMany();
    await prisma.gatewayAlarmLevelApplication.deleteMany();
    await prisma.buildingAlarmLevelConfigurationHistory.deleteMany();
    await prisma.buildingAlarmLevelConfiguration.deleteMany();
    await prisma.nodeGatewayProvisioningItem.deleteMany();
    await prisma.nodeGatewayProvisioningRequest.deleteMany();
    await prisma.gatewayCommand.deleteMany();
    await prisma.nodeGatewayAssignment.deleteMany();
    await prisma.gatewayBuildingAssignment.deleteMany();
    await prisma.companyDeviceAssignment.deleteMany();
    await prisma.node.deleteMany();
    await prisma.gateway.deleteMany();
    await prisma.nodeType.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.companyUserBuildingAccess.deleteMany();
    await prisma.companyUserAreaAccess.deleteMany();
    await prisma.companyUserPermission.deleteMany();
    await prisma.companyRolePermission.deleteMany();
    await prisma.companyUser.deleteMany();
    await prisma.companyRole.deleteMany();
    await prisma.buildingPlanImage.deleteMany();
    await prisma.constructionBuilding.deleteMany();
    await prisma.constructionArea.deleteMany();
    await prisma.company.deleteMany();
    await prisma.gssAdminUserPermission.deleteMany();
    await prisma.gssRolePermission.deleteMany();
    await prisma.gssAdminUser.deleteMany();
    await prisma.gssRole.deleteMany();
    await prisma.permission.deleteMany();

    const permissionKeys = [
      "dashboard.view",
      "monitoring.view",
      "monitoring.realtime",
      "mqtt-commands.view",
    ];
    await prisma.permission.createMany({
      data: permissionKeys.map((key) => {
        const [module, action] = key.split(".") as [string, string];
        return { action, key, module, scopeType: "BOTH" };
      }),
    });
    const permissions = await prisma.permission.findMany();
    const byKey = new Map(permissions.map((permission) => [permission.key, permission]));
    const passwordHash = await hash("test-password", 12);

    const [gssRole, realtimeRole, viewOnlyRole] = await Promise.all([
      prisma.gssRole.create({
        data: {
          key: "monitoring-admin",
          name: "Monitoring Admin",
          permissions: {
            createMany: {
              data: ["dashboard.view", "monitoring.view", "monitoring.realtime"].map((key) => ({
                permissionId: byKey.get(key)!.id,
              })),
            },
          },
        },
      }),
      prisma.companyRole.create({
        data: {
          key: "monitoring-realtime",
          name: "Monitoring Realtime",
          permissions: {
            createMany: {
              data: ["dashboard.view", "monitoring.view", "monitoring.realtime"].map((key) => ({
                permissionId: byKey.get(key)!.id,
              })),
            },
          },
        },
      }),
      prisma.companyRole.create({
        data: {
          key: "monitoring-view",
          name: "Monitoring View",
          permissions: { create: { permissionId: byKey.get("monitoring.view")!.id } },
        },
      }),
    ]);
    await prisma.gssAdminUser.create({
      data: {
        email: "p6-gss@example.com",
        name: "GSS Monitoring",
        passwordHash,
        roleId: gssRole.id,
      },
    });

    const [companyA, companyB] = await Promise.all([
      prisma.company.create({ data: { name: "Phase 6 Company A" } }),
      prisma.company.create({ data: { name: "Phase 6 Company B" } }),
    ]);
    const [areaA, areaAOther, areaB] = await Promise.all([
      prisma.constructionArea.create({ data: { companyId: companyA.id, name: "Allowed Site" } }),
      prisma.constructionArea.create({ data: { companyId: companyA.id, name: "Other Site" } }),
      prisma.constructionArea.create({ data: { companyId: companyB.id, name: "Foreign Site" } }),
    ]);
    const [allowedBuilding, otherBuilding, foreignBuilding] = await Promise.all([
      prisma.constructionBuilding.create({
        data: { areaId: areaA.id, companyId: companyA.id, title: "Allowed Building" },
      }),
      prisma.constructionBuilding.create({
        data: { areaId: areaAOther.id, companyId: companyA.id, title: "Other Building" },
      }),
      prisma.constructionBuilding.create({
        data: { areaId: areaB.id, companyId: companyB.id, title: "Foreign Building" },
      }),
    ]);
    allowedBuildingId = allowedBuilding.id;
    otherBuildingId = otherBuilding.id;
    foreignBuildingId = foreignBuilding.id;

    const [doorType, angleType, gangformType] = await Promise.all([
      prisma.nodeType.create({
        data: {
          displayName: "Door Node",
          imageAssetKey: "door-node.png",
          key: "door_node",
          numericCode: 0,
        },
      }),
      prisma.nodeType.create({
        data: {
          displayName: "Angle Node",
          imageAssetKey: "angle-node.png",
          key: "angle_node",
          numericCode: 1,
        },
      }),
      prisma.nodeType.create({
        data: {
          displayName: "Gangform Node",
          imageAssetKey: "gangform.png",
          key: "gangform_node",
          numericCode: 2,
        },
      }),
    ]);
    angleNodeTypeId = angleType.id;
    const [gateway, otherGateway, foreignGateway] = await Promise.all([
      prisma.gateway.create({ data: { gatewayType: "NODES_GATEWAY", serialNumber: "GW-P6-0001" } }),
      prisma.gateway.create({ data: { gatewayType: "NODES_GATEWAY", serialNumber: "GW-P6-0002" } }),
      prisma.gateway.create({ data: { gatewayType: "NODES_GATEWAY", serialNumber: "GW-P6-9999" } }),
    ]);
    const [doorNode, angleNode, gangformNode, otherNode, foreignNode] = await Promise.all([
      prisma.node.create({ data: { nodeTypeId: doorType.id, number: "D-P6-001" } }),
      prisma.node.create({ data: { nodeTypeId: angleType.id, number: "A-P6-001" } }),
      prisma.node.create({ data: { nodeTypeId: gangformType.id, number: "G-P6-001" } }),
      prisma.node.create({ data: { nodeTypeId: doorType.id, number: "D-P6-OTHER" } }),
      prisma.node.create({ data: { nodeTypeId: doorType.id, number: "D-P6-FOREIGN" } }),
    ]);
    doorNodeId = doorNode.id;
    angleNodeId = angleNode.id;
    gangformNodeId = gangformNode.id;

    await Promise.all([
      prisma.companyDeviceAssignment.create({
        data: { companyId: companyA.id, gatewayId: gateway.id },
      }),
      prisma.companyDeviceAssignment.create({
        data: { companyId: companyA.id, gatewayId: otherGateway.id },
      }),
      prisma.companyDeviceAssignment.create({
        data: { companyId: companyB.id, gatewayId: foreignGateway.id },
      }),
      prisma.companyDeviceAssignment.create({
        data: { companyId: companyA.id, nodeId: doorNode.id },
      }),
      prisma.companyDeviceAssignment.create({
        data: { companyId: companyA.id, nodeId: angleNode.id },
      }),
      prisma.companyDeviceAssignment.create({
        data: { companyId: companyA.id, nodeId: gangformNode.id },
      }),
      prisma.companyDeviceAssignment.create({
        data: { companyId: companyA.id, nodeId: otherNode.id },
      }),
      prisma.companyDeviceAssignment.create({
        data: { companyId: companyB.id, nodeId: foreignNode.id },
      }),
      prisma.gatewayBuildingAssignment.create({
        data: { buildingId: allowedBuilding.id, gatewayId: gateway.id },
      }),
      prisma.gatewayBuildingAssignment.create({
        data: { buildingId: otherBuilding.id, gatewayId: otherGateway.id },
      }),
      prisma.gatewayBuildingAssignment.create({
        data: { buildingId: foreignBuilding.id, gatewayId: foreignGateway.id },
      }),
      prisma.nodeGatewayAssignment.create({ data: { gatewayId: gateway.id, nodeId: doorNode.id } }),
      prisma.nodeGatewayAssignment.create({
        data: { gatewayId: gateway.id, nodeId: angleNode.id },
      }),
      prisma.nodeGatewayAssignment.create({
        data: { gatewayId: gateway.id, nodeId: gangformNode.id },
      }),
      prisma.nodeGatewayAssignment.create({
        data: { gatewayId: otherGateway.id, nodeId: otherNode.id },
      }),
      prisma.nodeGatewayAssignment.create({
        data: { gatewayId: foreignGateway.id, nodeId: foreignNode.id },
      }),
    ]);

    const [scopedUser, viewOnlyUser, foreignUser] = await Promise.all([
      prisma.companyUser.create({
        data: {
          companyId: companyA.id,
          email: "p6-scoped@example.com",
          name: "Scoped",
          passwordHash,
          roleId: realtimeRole.id,
        },
      }),
      prisma.companyUser.create({
        data: {
          companyId: companyA.id,
          email: "p6-view-only@example.com",
          name: "View Only",
          passwordHash,
          roleId: viewOnlyRole.id,
        },
      }),
      prisma.companyUser.create({
        data: {
          companyId: companyB.id,
          email: "p6-foreign@example.com",
          name: "Foreign",
          passwordHash,
          roleId: realtimeRole.id,
        },
      }),
    ]);
    await prisma.companyUser.create({
      data: {
        companyId: companyA.id,
        email: "p6-no-scope@example.com",
        name: "No Scope",
        passwordHash,
        roleId: realtimeRole.id,
      },
    });
    await Promise.all([
      prisma.companyUserBuildingAccess.create({
        data: { buildingId: allowedBuilding.id, companyUserId: scopedUser.id },
      }),
      prisma.companyUserBuildingAccess.create({
        data: { buildingId: allowedBuilding.id, companyUserId: viewOnlyUser.id },
      }),
      prisma.companyUserBuildingAccess.create({
        data: { buildingId: foreignBuilding.id, companyUserId: foreignUser.id },
      }),
    ]);

    scopedToken = await login("/auth/company/login", "p6-scoped@example.com");
    viewOnlyToken = await login("/auth/company/login", "p6-view-only@example.com");
    noScopeToken = await login("/auth/company/login", "p6-no-scope@example.com");
    foreignToken = await login("/auth/company/login", "p6-foreign@example.com");
    gssToken = await login("/auth/gss/login", "p6-gss@example.com");
  });

  afterAll(async () => {
    await app?.close();
  });

  async function login(path: string, email: string): Promise<string> {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response = await request(server)
      .post(path)
      .set("Cookie", "gss_csrf=test-csrf-token")
      .set("x-csrf-token", "test-csrf-token")
      .send({ email, password: "test-password" })
      .expect(201);
    const setCookies = response.headers["set-cookie"];
    const cookieValues = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
    return ["gss_csrf=test-csrf-token", ...cookieValues.map((cookie) => cookie.split(";")[0])].join(
      "; ",
    );
  }

  async function waitForCount(model: "latestNodeState" | "sensorReading", count: number) {
    for (let index = 0; index < 100; index += 1) {
      const actual =
        model === "sensorReading"
          ? await prisma.sensorReading.count()
          : await prisma.latestNodeState.count();
      if (actual >= count) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`${model} did not reach ${count}.`);
  }

  it("persists valid readings for all three node types and upserts latest state", async () => {
    const base = process.env.MQTT_TOPIC_BASE ?? "GSSIOT/test";
    monitoring.simulateSensorMessage(`${base}/GATE_PUB/GRM22JU22PGW-P6-0001`, {
      betChk: 92,
      doorChk: 1,
      doorNum: "D-P6-001",
      msgId: "door-1",
    });
    monitoring.simulateSensorMessage(`${base}/GATE_ANG/GW-P6-0001`, {
      angle_x: 1.5,
      angle_y: 0.1,
      doorNum: "A-P6-001",
      msgId: "angle-1",
    });
    monitoring.simulateSensorMessage(`${base}/GATE_FORM/GW-P6-0001`, {
      angle_x: 2.5,
      angle_y: 0.2,
      doorNum: "G-P6-001",
      msgId: "gangform-1",
      nodeType: "vertical",
    });

    await waitForCount("sensorReading", 3);
    await waitForCount("latestNodeState", 3);
    expect(
      await prisma.latestNodeState.findUnique({ where: { nodeId: doorNodeId } }),
    ).toMatchObject({
      buildingId: allowedBuildingId,
      status: "DANGER",
    });
    expect(
      await prisma.latestNodeState.findUnique({ where: { nodeId: angleNodeId } }),
    ).toMatchObject({
      status: "UNCONFIGURED",
    });
  });

  it("serves bounded global Admin monitoring options and aggregates without Company scope", async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    await request(server)
      .get("/admin/monitoring/options")
      .set("Cookie", gssToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(body.companies).toHaveLength(2);
        expect(body.areas).toHaveLength(3);
        expect(body.buildings).toHaveLength(3);
      });
    await request(server)
      .get(
        `/admin/monitoring/summary?companyId=${(await prisma.company.findFirstOrThrow({ where: { name: "Phase 6 Company A" } })).id}`,
      )
      .set("Cookie", gssToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(body.gateways.total).toBeGreaterThanOrEqual(2);
        expect(body.severityDistribution).toHaveProperty("safe");
        expect(body.buildings).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              building: expect.objectContaining({ title: "Allowed Building" }),
            }),
          ]),
        );
        expect(body.recentNodes.length).toBeLessThanOrEqual(8);
      });
    await request(server)
      .get("/admin/monitoring/options")
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(403);
  });

  it("classifies angle readings from backend thresholds and stores evidence", async () => {
    const base = process.env.MQTT_TOPIC_BASE ?? "GSSIOT/test";
    await prisma.buildingAlarmLevelConfiguration.create({
      data: {
        buildingId: allowedBuildingId,
        cautionThreshold: 1,
        companyId: (
          await prisma.constructionBuilding.findUniqueOrThrow({ where: { id: allowedBuildingId } })
        ).companyId,
        dangerThreshold: 4,
        enabled: true,
        nodeTypeId: angleNodeTypeId,
        updatedByType: "SYSTEM",
        version: 1,
        warningThreshold: 2,
      },
    });

    monitoring.simulateSensorMessage(`${base}/GATE_ANG/GW-P6-0001`, {
      angle_x: -2,
      angle_y: 0.2,
      doorNum: "A-P6-001",
      msgId: "angle-phase-9-warning",
      status: "safe",
    });
    await waitForCount("sensorReading", 4);
    const warning = await prisma.latestNodeState.findUniqueOrThrow({
      where: { nodeId: angleNodeId },
    });
    expect(warning.status).toBe("WARNING");
    expect(warning.classificationEvidence).toMatchObject({
      absoluteAngleX: 2,
      absoluteAngleY: 0.2,
      classification: "warning",
      configurationState: "CONFIGURED",
      metric: 2,
      rawAngleX: -2,
      rawAngleY: 0.2,
    });

    monitoring.simulateSensorMessage(`${base}/GATE_ANG/GW-P6-0001`, {
      angle_x: 0.5,
      angle_y: 0.2,
      doorNum: "A-P6-001",
      msgId: "angle-phase-9-payload-status-ignored",
      status: "danger",
    });
    await waitForCount("sensorReading", 5);
    expect(
      await prisma.latestNodeState.findUnique({ where: { nodeId: angleNodeId } }),
    ).toMatchObject({
      status: "SAFE",
    });
  });

  it("retains ACK-applied fault-filtered readings with evidence", async () => {
    const base = process.env.MQTT_TOPIC_BASE ?? "GSSIOT/test";
    const assignment = await prisma.nodeGatewayAssignment.findFirstOrThrow({
      where: { nodeId: angleNodeId, status: "ACTIVE" },
    });
    await prisma.gatewayFaultFilterAppliedState.upsert({
      create: {
        applied: true,
        gatewayId: assignment.gatewayId,
        nodeId: angleNodeId,
        nodeTypeId: angleNodeTypeId,
        status: "ACKNOWLEDGED",
      },
      update: { applied: true, status: "ACKNOWLEDGED" },
      where: {
        gatewayId_nodeTypeId_nodeId: {
          gatewayId: assignment.gatewayId,
          nodeId: angleNodeId,
          nodeTypeId: angleNodeTypeId,
        },
      },
    });
    const before = await prisma.sensorReading.count();
    monitoring.simulateSensorMessage(`${base}/GATE_ANG/GW-P6-0001`, {
      angle_x: 4.5,
      angle_y: 0,
      doorNum: "A-P6-001",
      msgId: "angle-phase-9-filtered",
    });
    await waitForCount("sensorReading", before + 1);
    const latest = await prisma.latestNodeState.findUniqueOrThrow({
      where: { nodeId: angleNodeId },
    });
    expect(latest.faultFiltered).toBe(true);
    expect(latest.classificationEvidence).toMatchObject({
      faultFiltered: true,
      faultFilterState: "APPLIED",
    });
    expect(
      await prisma.sensorReading.count({ where: { nodeId: angleNodeId, faultFiltered: true } }),
    ).toBeGreaterThanOrEqual(1);
  });

  it("deduplicates readings with the same gateway message id", async () => {
    const base = process.env.MQTT_TOPIC_BASE ?? "GSSIOT/test";
    const before = await prisma.sensorReading.count();
    const payload = { betChk: 77, doorChk: 0, doorNum: "D-P6-001", msgId: "door-duplicate" };
    monitoring.simulateSensorMessage(`${base}/GATE_PUB/GW-P6-0001`, payload);
    await waitForCount("sensorReading", before + 1);
    const acceptedLastSeenAt = (
      await prisma.latestNodeState.findUniqueOrThrow({ where: { nodeId: doorNodeId } })
    ).lastSeenAt;
    monitoring.simulateSensorMessage(`${base}/GATE_PUB/GW-P6-0001`, payload);
    monitoring.simulateSensorMessage(`${base}/GATE_PUB/GW-P6-0001`, {
      doorNum: "D-P6-001",
      msgId: "door-malformed-no-values",
    });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await prisma.sensorReading.count()).toBe(before + 1);
    expect(
      (await prisma.latestNodeState.findUniqueOrThrow({ where: { nodeId: doorNodeId } }))
        .lastSeenAt,
    ).toEqual(acceptedLastSeenAt);
  });

  it("refreshes gateway connectivity from heartbeats without creating readings", async () => {
    const base = process.env.MQTT_TOPIC_BASE ?? "GSSIOT/test";
    const readingsBefore = await prisma.sensorReading.count();
    const statesBefore = await prisma.latestNodeState.count();
    await prisma.gateway.update({
      data: { lastSeenAt: null },
      where: { serialNumber: "GW-P6-0002" },
    });
    const foreignBefore = (
      await prisma.gateway.findUniqueOrThrow({ where: { serialNumber: "GW-P6-9999" } })
    ).lastSeenAt;

    monitoring.simulateSensorMessage(`${base}/GATE_PUB/GRM22JU22PGW-P6-0002`, {
      Gate_sts: 1,
      SN: "GRM22JU22PGW-P6-0002",
      door_nodes: ["D-P6-OTHER"],
      door_nodes_sts: [0],
    });
    // SN naming another gateway than the topic must not refresh either gateway.
    monitoring.simulateSensorMessage(`${base}/GATE_PUB/GRM22JU22PGW-P6-9999`, {
      Gate_sts: 1,
      SN: "GRM22JU22PGW-P6-0001",
    });

    let lastSeenAt: Date | null = null;
    for (let index = 0; index < 100 && !lastSeenAt; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      lastSeenAt = (
        await prisma.gateway.findUniqueOrThrow({ where: { serialNumber: "GW-P6-0002" } })
      ).lastSeenAt;
    }
    expect(lastSeenAt).toBeInstanceOf(Date);
    expect(Date.now() - lastSeenAt!.getTime()).toBeLessThan(60_000);
    expect(
      (await prisma.gateway.findUniqueOrThrow({ where: { serialNumber: "GW-P6-9999" } }))
        .lastSeenAt,
    ).toEqual(foreignBefore);
    expect(await prisma.sensorReading.count()).toBe(readingsBefore);
    expect(await prisma.latestNodeState.count()).toBe(statesBefore);

    // A late heartbeat never moves liveness backwards.
    await expect(
      monitoring.recordGatewayHeartbeat(
        { gatewaySerial: "GW-P6-0002" },
        { receivedAt: new Date(lastSeenAt!.getTime() - 60_000) },
      ),
    ).resolves.toEqual({ heartbeat: true, updated: false });
    expect(
      (await prisma.gateway.findUniqueOrThrow({ where: { serialNumber: "GW-P6-0002" } }))
        .lastSeenAt,
    ).toEqual(lastSeenAt);
    await expect(
      monitoring.recordGatewayHeartbeat({ gatewaySerial: "GW-UNKNOWN" }),
    ).resolves.toEqual({ heartbeat: true, updated: false });
  });

  it("enforces scope and returns building/node-type filtered monitoring data with paginated history", async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const to = new Date(Date.now() + 60_000).toISOString();
    const from = new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString();
    const range = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;

    await request(server)
      .get(`/company/buildings/${allowedBuildingId}/monitoring`)
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(
          body.nodeTypes.find(
            (item: { nodeType: { key: string } }) => item.nodeType.key === "door_node",
          ).count,
        ).toBe(1);
      });

    await request(server)
      .get(`/company/buildings/${allowedBuildingId}/monitoring/door_node`)
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(body.states).toHaveLength(1);
        expect(body.states[0].node.id).toBe(doorNodeId);
      });

    await request(server)
      .get(`/company/buildings/${allowedBuildingId}/monitoring/angle_node`)
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(body.states).toHaveLength(1);
        expect(body.states[0].node.id).toBe(angleNodeId);
      });

    await request(server)
      .get(`/company/buildings/${allowedBuildingId}/monitoring/gangform_node`)
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(body.states[0].node.id).toBe(gangformNodeId);
      });

    await request(server)
      .get(
        `/company/buildings/${allowedBuildingId}/monitoring/door_node/nodes/${doorNodeId}/history?page=1&pageSize=50&${range}`,
      )
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toHaveLength(2);
        expect(body.pageSize).toBe(50);
        expect(body.total).toBeGreaterThanOrEqual(2);
      });
    await request(server)
      .get(
        `/company/buildings/${allowedBuildingId}/monitoring/door_node/nodes/${doorNodeId}/history/chart?${range}`,
      )
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(body.items.length).toBeGreaterThanOrEqual(2);
        expect(body.returnedPointCount).toBe(body.items.length);
        expect(body.sampleLimit).toBe(500);
        expect(body.items.map((item: { receivedAt: string }) => item.receivedAt)).toEqual(
          [...body.items]
            .map((item: { receivedAt: string }) => item.receivedAt)
            .sort((left, right) => left.localeCompare(right)),
        );
      });
    const boundaryReadings = await prisma.sensorReading.findMany({
      orderBy: [{ receivedAt: "asc" }, { id: "asc" }],
      select: { id: true, receivedAt: true },
      take: 2,
      where: { nodeId: doorNodeId },
    });
    expect(boundaryReadings).toHaveLength(2);
    const boundaryFrom = boundaryReadings[0]!.receivedAt.toISOString();
    const boundaryTo = boundaryReadings[1]!.receivedAt.toISOString();
    await request(server)
      .get(
        `/company/buildings/${allowedBuildingId}/monitoring/door_node/nodes/${doorNodeId}/history?page=1&pageSize=50&from=${encodeURIComponent(boundaryFrom)}&to=${encodeURIComponent(boundaryTo)}`,
      )
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200)
      .expect(({ body }) => {
        expect(body.items.map((item: { id: string }) => item.id)).toContain(
          boundaryReadings[0]!.id,
        );
        expect(body.items.map((item: { id: string }) => item.id)).not.toContain(
          boundaryReadings[1]!.id,
        );
      });
    await request(server)
      .get(
        `/admin/monitoring/buildings/${allowedBuildingId}/node-types/door_node/nodes/${doorNodeId}/history/chart?${range}`,
      )
      .set("Cookie", gssToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200);
    await request(server)
      .get(
        `/company/buildings/${allowedBuildingId}/monitoring/door_node/nodes/${doorNodeId}/history?page=1&pageSize=25&${range}`,
      )
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(400);
    await request(server)
      .get(
        `/company/buildings/${allowedBuildingId}/monitoring/door_node/nodes/${doorNodeId}/history?page=1&pageSize=50&from=2026-07-01T00%3A00%3A00.000Z&to=2026-07-03T00%3A00%3A00.000Z`,
      )
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(400);

    await request(server)
      .get(`/company/buildings/${otherBuildingId}/monitoring/door_node`)
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(404);
    await request(server)
      .get(`/company/buildings/${allowedBuildingId}/monitoring/door_node`)
      .set("Cookie", noScopeToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(404);
    await request(server)
      .get(`/company/buildings/${allowedBuildingId}/monitoring/door_node`)
      .set("Cookie", foreignToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(404);
    await request(server)
      .get(`/admin/monitoring/buildings/${allowedBuildingId}/node-types/door_node`)
      .set("Cookie", gssToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200);
    expect(foreignBuildingId).toBeDefined();
  });

  it("serves server-filtered Sensor History tables and chart data for Admin and scoped Company contexts", async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const building = await prisma.constructionBuilding.findUniqueOrThrow({
      where: { id: allowedBuildingId },
    });
    const adminOptions = await request(server)
      .get("/admin/monitoring/history/options")
      .set("Cookie", gssToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200);
    expect(
      adminOptions.body.buildings.some((item: { id: string }) => item.id === allowedBuildingId),
    ).toBe(true);
    expect(adminOptions.body.nodes.some((item: { id: string }) => item.id === doorNodeId)).toBe(
      true,
    );
    const companyOptions = await request(server)
      .get("/company/monitoring/history/options")
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200);
    expect(companyOptions.body.companies).toEqual([]);
    expect(companyOptions.body.buildings.map((item: { id: string }) => item.id)).toEqual([
      allowedBuildingId,
    ]);
    const from = encodeURIComponent(new Date(Date.now() - 30 * 24 * 60 * 60 * 1_000).toISOString());
    const to = encodeURIComponent(new Date(Date.now() + 60_000).toISOString());
    const baseQuery = `from=${from}&to=${to}&buildingId=${allowedBuildingId}&page=1&pageSize=50`;
    const admin = await request(server)
      .get(`/admin/monitoring/history?${baseQuery}&companyId=${building.companyId}`)
      .set("Cookie", gssToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200);
    expect(admin.body).toMatchObject({ page: 1, pageSize: 50 });
    expect(admin.body.items.length).toBeGreaterThan(0);
    expect(
      admin.body.items.every(
        (item: { buildingId: string }) => item.buildingId === allowedBuildingId,
      ),
    ).toBe(true);

    const chart = await request(server)
      .get(`/admin/monitoring/history/chart?${baseQuery}`)
      .set("Cookie", gssToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200);
    expect(chart.body).toMatchObject({ sampleLimit: 500, sampled: false });
    expect(chart.body.returnedPointCount).toBe(chart.body.items.length);

    const company = await request(server)
      .get(`/company/monitoring/history?${baseQuery}`)
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(200);
    expect(company.body.items.length).toBeGreaterThan(0);
    await request(server)
      .get(
        `/company/monitoring/history?from=${from}&to=${to}&buildingId=${otherBuildingId}&page=1&pageSize=50`,
      )
      .set("Cookie", scopedToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(404);
    const overLimitFrom = encodeURIComponent(
      new Date(Date.now() - 32 * 24 * 60 * 60 * 1_000).toISOString(),
    );
    await request(server)
      .get(`/admin/monitoring/history?from=${overLimitFrom}&to=${to}&page=1&pageSize=50`)
      .set("Cookie", gssToken)
      .set("x-csrf-token", "test-csrf-token")
      .expect(400);
  });

  it("authorizes Socket.IO joins and emits updates only to the correct room", async () => {
    const authorized = await connect(scopedToken);
    const viewOnly = await connect(viewOnlyToken);
    const wrongRoom = await connect(scopedToken);
    const base = process.env.MQTT_TOPIC_BASE ?? "GSSIOT/test";

    const joinAck = await emitAck(authorized, "monitoring:join", {
      buildingId: allowedBuildingId,
      nodeType: "door_node",
    });
    expect(joinAck.ok).toBe(true);
    const deniedAck = await emitAck(viewOnly, "monitoring:join", {
      buildingId: allowedBuildingId,
      nodeType: "door_node",
    });
    expect(deniedAck.ok).toBe(false);
    const wrongJoinAck = await emitAck(wrongRoom, "monitoring:join", {
      buildingId: allowedBuildingId,
      nodeType: "angle_node",
    });
    expect(wrongJoinAck.ok).toBe(true);

    const eventPromise = onceEvent(authorized, "monitoring:node-state");
    let leaked = false;
    wrongRoom.once("monitoring:node-state", () => {
      leaked = true;
    });

    monitoring.simulateSensorMessage(`${base}/GATE_PUB/GW-P6-0001`, {
      betChk: 88,
      doorChk: 0,
      doorNum: "D-P6-001",
      msgId: "door-realtime",
    });
    const event = await eventPromise;
    expect(event.state.nodeId).toBe(doorNodeId);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(leaked).toBe(false);

    authorized.disconnect();
    viewOnly.disconnect();
    wrongRoom.disconnect();
  });

  it("transitions at the exact five-minute heartbeat boundary and recovers on the next reading", async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const authorized = await connect(scopedToken);
    const foreign = await connect(foreignToken);
    expect(
      (
        await emitAck(authorized, "monitoring:join", {
          buildingId: allowedBuildingId,
          nodeType: "door_node",
        })
      ).ok,
    ).toBe(true);
    expect(
      (
        await emitAck(foreign, "monitoring:join", {
          buildingId: foreignBuildingId,
          nodeType: "door_node",
        })
      ).ok,
    ).toBe(true);

    const cycleNow = new Date("2026-08-03T12:00:00.000Z");
    const freshLastSeenAt = new Date(cycleNow.getTime() - 5 * 60 * 1_000 + 1);
    const exactLastSeenAt = new Date(cycleNow.getTime() - 5 * 60 * 1_000);
    const values = { batteryLevel: 88, doorState: "closed" };
    await prisma.latestNodeState.updateMany({ data: { lastSeenAt: freshLastSeenAt } });
    await prisma.latestNodeState.update({
      data: { lastSeenAt: freshLastSeenAt, status: "SAFE", values },
      where: { nodeId: doorNodeId },
    });
    expect(
      (
        await emitAck(authorized, "monitoring:join", {
          buildingId: allowedBuildingId,
          nodeType: "angle_node",
        })
      ).ok,
    ).toBe(true);
    let ineligibleEvent = false;
    authorized.on("monitoring:node-state", (event: { state: { nodeId: string } }) => {
      if (event.state.nodeId === angleNodeId) ineligibleEvent = true;
    });
    await prisma.latestNodeState.update({
      data: { lastSeenAt: exactLastSeenAt, status: "SAFE" },
      where: { nodeId: angleNodeId },
    });
    await prisma.node.update({ data: { status: "INACTIVE" }, where: { id: angleNodeId } });
    await expect(offlineEvaluator.runCycle(cycleNow)).resolves.toMatchObject({ transitioned: 0 });
    await prisma.node.update({ data: { status: "ACTIVE" }, where: { id: angleNodeId } });
    const angleCompanyAssignment = await prisma.companyDeviceAssignment.findFirstOrThrow({
      where: { nodeId: angleNodeId, status: "ACTIVE" },
    });
    await prisma.companyDeviceAssignment.update({
      data: {
        activeKey: angleCompanyAssignment.id,
        status: "ENDED",
        unassignedAt: cycleNow,
      },
      where: { id: angleCompanyAssignment.id },
    });
    await expect(offlineEvaluator.runCycle(cycleNow)).resolves.toMatchObject({ transitioned: 0 });
    await prisma.companyDeviceAssignment.update({
      data: { activeKey: "active", status: "ACTIVE", unassignedAt: null },
      where: { id: angleCompanyAssignment.id },
    });
    await prisma.constructionBuilding.update({
      data: { deletedAt: cycleNow },
      where: { id: allowedBuildingId },
    });
    await expect(offlineEvaluator.runCycle(cycleNow)).resolves.toMatchObject({ transitioned: 0 });
    await prisma.constructionBuilding.update({
      data: { deletedAt: null },
      where: { id: allowedBuildingId },
    });
    expect(
      await prisma.latestNodeState.findUniqueOrThrow({ where: { nodeId: angleNodeId } }),
    ).toMatchObject({ lastSeenAt: exactLastSeenAt, status: "SAFE" });
    await prisma.latestNodeState.update({
      data: { lastSeenAt: freshLastSeenAt },
      where: { nodeId: angleNodeId },
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(ineligibleEvent).toBe(false);
    const readingsBefore = await prisma.sensorReading.count();

    await expect(offlineEvaluator.runCycle(cycleNow)).resolves.toMatchObject({ transitioned: 0 });
    await request(server)
      .get(`/company/buildings/${allowedBuildingId}/monitoring/door_node`)
      .set("Cookie", scopedToken)
      .expect(200)
      .expect(({ body }) => {
        expect(
          body.states.find((state: { nodeId: string }) => state.nodeId === doorNodeId),
        ).toMatchObject({ status: "safe" });
      });

    await prisma.latestNodeState.update({
      data: { lastSeenAt: exactLastSeenAt },
      where: { nodeId: doorNodeId },
    });
    const offlineEvent = onceNodeStateEvent(authorized);
    let leaked = false;
    foreign.once("monitoring:node-state", () => {
      leaked = true;
    });
    await expect(offlineEvaluator.runCycle(cycleNow)).resolves.toMatchObject({ transitioned: 1 });
    await expect(offlineEvent).resolves.toMatchObject({
      state: {
        lastSeenAt: exactLastSeenAt.toISOString(),
        nodeId: doorNodeId,
        status: "offline",
        values,
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(leaked).toBe(false);
    expect(await prisma.sensorReading.count()).toBe(readingsBefore);

    await request(server)
      .get(`/admin/monitoring/buildings/${allowedBuildingId}/node-types/door_node`)
      .set("Cookie", gssToken)
      .expect(200)
      .expect(({ body }) => {
        expect(
          body.states.find((state: { nodeId: string }) => state.nodeId === doorNodeId),
        ).toMatchObject({ lastSeenAt: exactLastSeenAt.toISOString(), status: "offline", values });
      });
    await request(server)
      .get(`/admin/monitoring/summary?buildingId=${allowedBuildingId}`)
      .set("Cookie", gssToken)
      .expect(200)
      .expect(({ body }) => expect(body.severityDistribution.offline).toBeGreaterThanOrEqual(1));
    await request(server)
      .get("/admin/dashboard/summary?range=7d")
      .set("Cookie", gssToken)
      .expect(200)
      .expect(({ body }) => expect(body.severityDistribution.offline).toBeGreaterThanOrEqual(1));

    const recoveredEvent = onceNodeStateEvent(authorized);
    monitoring.simulateSensorMessage(
      `${process.env.MQTT_TOPIC_BASE ?? "GSSIOT/test"}/GATE_PUB/GW-P6-0001`,
      {
        betChk: 87,
        doorChk: 0,
        doorNum: "D-P6-001",
        msgId: "door-offline-recovery",
      },
    );
    await expect(recoveredEvent).resolves.toMatchObject({
      state: { nodeId: doorNodeId, status: "safe" },
    });
    await request(server)
      .get(`/company/buildings/${allowedBuildingId}/monitoring/door_node`)
      .set("Cookie", scopedToken)
      .expect(200)
      .expect(({ body }) => {
        expect(
          body.states.find((state: { nodeId: string }) => state.nodeId === doorNodeId),
        ).toMatchObject({ status: "safe" });
      });

    authorized.disconnect();
    foreign.disconnect();
  });

  it("rejects wrong-context, expired and revoked access cookies on Socket.IO joins", async () => {
    const env = loadApiEnv();
    const user = await prisma.companyUser.findUniqueOrThrow({
      where: { email: "p6-scoped@example.com" },
    });
    const basePayload = {
      context: "company-user",
      sub: user.id,
      tokenVersion: user.tokenVersion,
      typ: "access",
    } as const;
    const [wrongContext, expired, revoked] = await Promise.all([
      jwt.signAsync(basePayload, {
        audience: "gss-admin",
        expiresIn: 900,
        secret: env.JWT_ACCESS_SECRET,
      }),
      jwt.signAsync(basePayload, {
        audience: "company-user",
        expiresIn: -1,
        secret: env.JWT_ACCESS_SECRET,
      }),
      jwt.signAsync(
        { ...basePayload, tokenVersion: user.tokenVersion - 1 },
        {
          audience: "company-user",
          expiresIn: 900,
          secret: env.JWT_ACCESS_SECRET,
        },
      ),
    ]);

    for (const token of [wrongContext, expired, revoked]) {
      const socket = await connect(`gss_access=${token}`);
      const ack = await emitAck(socket, "monitoring:join", {
        buildingId: allowedBuildingId,
        nodeType: "door_node",
      });
      expect(ack.ok).toBe(false);
      socket.disconnect();
    }
  });

  async function connect(token: string): Promise<Socket> {
    const socket = connectSocket(serverUrl, {
      extraHeaders: { cookie: token },
      forceNew: true,
      transports: ["websocket"],
      withCredentials: true,
    });
    await onceConnect(socket);
    return socket;
  }

  function onceConnect(socket: Socket): Promise<void> {
    return new Promise((resolve, reject) => {
      socket.once("connect", () => resolve());
      socket.once("connect_error", reject);
    });
  }

  function emitAck(
    socket: Socket,
    event: string,
    payload: Record<string, unknown>,
  ): Promise<{ ok: boolean }> {
    return new Promise((resolve) => {
      socket.emit(event, payload, (ack: { ok: boolean }) => resolve(ack));
    });
  }

  function onceEvent(socket: Socket, event: string): Promise<{ state: { nodeId: string } }> {
    return new Promise((resolve) => {
      socket.once(event, (payload: { state: { nodeId: string } }) => resolve(payload));
    });
  }

  function onceNodeStateEvent(socket: Socket): Promise<{
    state: {
      lastSeenAt: string;
      nodeId: string;
      status: string;
      values: Record<string, unknown>;
    };
  }> {
    return new Promise((resolve) => socket.once("monitoring:node-state", resolve));
  }
});
