import { readFileSync } from "node:fs";
import path from "node:path";

import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const migrationSql = readFileSync(
  path.resolve(
    __dirname,
    "../../prisma/migrations/20261203090000_default_manager_notifications_view/migration.sql",
  ),
  "utf8",
);

describe("default manager roles receive notifications.view (migration)", () => {
  const prisma = new PrismaClient();
  const roleIds: Record<string, string> = {};

  beforeAll(async () => {
    await prisma.permission.createMany({
      data: [
        { action: "view", key: "notifications.view", module: "notifications", scopeType: "BOTH" },
        { action: "view", key: "alarms.view", module: "alarms", scopeType: "BOTH" },
      ],
    });
    const alarmsView = await prisma.permission.findUniqueOrThrow({ where: { key: "alarms.view" } });
    const [companyA, companyB] = await Promise.all([
      prisma.company.create({ data: { name: "Roles Company A" } }),
      prisma.company.create({ data: { name: "Roles Company B" } }),
    ]);
    const roles: Array<[string, string | null, string, boolean]> = [
      ["templateSite", null, "site_manager", true],
      ["templateBuilding", null, "building_manager", true],
      ["templateViewer", null, "viewer", true],
      ["companySite", companyA.id, "site_manager", true],
      ["companyBuilding", companyA.id, "building_manager", true],
      ["companyViewer", companyA.id, "viewer", true],
      ["customSiteKey", companyB.id, "site_manager", false],
    ];
    for (const [name, companyId, key, isSystem] of roles) {
      const role = await prisma.companyRole.create({
        data: {
          companyId,
          isSystem,
          key,
          name,
          permissions: { create: [{ permissionId: alarmsView.id }] },
        },
      });
      roleIds[name] = role.id;
    }
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function hasNotificationsView(roleId: string) {
    const count = await prisma.companyRolePermission.count({
      where: { permission: { key: "notifications.view" }, roleId },
    });
    return count === 1;
  }

  it("adds the permission to system site/building manager templates and company copies only", async () => {
    await prisma.$executeRawUnsafe(migrationSql);

    expect(await hasNotificationsView(roleIds.templateSite!)).toBe(true);
    expect(await hasNotificationsView(roleIds.templateBuilding!)).toBe(true);
    expect(await hasNotificationsView(roleIds.companySite!)).toBe(true);
    expect(await hasNotificationsView(roleIds.companyBuilding!)).toBe(true);
    expect(await hasNotificationsView(roleIds.templateViewer!)).toBe(false);
    expect(await hasNotificationsView(roleIds.companyViewer!)).toBe(false);
    expect(await hasNotificationsView(roleIds.customSiteKey!)).toBe(false);
    // Existing permissions are preserved.
    expect(
      await prisma.companyRolePermission.count({
        where: { permission: { key: "alarms.view" }, roleId: roleIds.companySite! },
      }),
    ).toBe(1);
  });

  it("is idempotent when applied again", async () => {
    const before = await prisma.companyRolePermission.count();
    await prisma.$executeRawUnsafe(migrationSql);
    expect(await prisma.companyRolePermission.count()).toBe(before);
  });
});
