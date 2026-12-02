-- DEC-2026-12-03-01: Site and Building Managers receive alarm notifications (blueprint 6.2).
-- Adds notifications.view to the system role templates and every company-owned copy of the
-- site_manager and building_manager default roles. Custom roles are untouched and the insert is
-- idempotent. On a database that has not been seeded yet nothing matches and the seed applies it.
INSERT INTO "CompanyRolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "CompanyRole" AS role
CROSS JOIN "Permission" AS permission
WHERE role."key" IN ('site_manager', 'building_manager')
  AND role."isSystem" = true
  AND permission."key" = 'notifications.view'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
