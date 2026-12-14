# GSS IoT V3 — Project State

## Current phase

`PHASE_13_COMPLETE`

`PRE_PHASE_14_REFACTOR_COMPLETE` as of 2026-07-22.

`PHASE_14_IN_PROGRESS_DEPLOYMENT_BASELINE_COMPLETE` as of 2026-08-04. Production infrastructure
acceptance, legacy-data migration, approved destructive retention/purge enablement and live provider
verification remain pending.

## Last completed milestone

Phase 12 notifications and alarm operations UI is `PHASE_12_COMPLETE` as of 2026-07-21 after automated verification, the Phase 12 maintenance fix and manual end-to-end sensor-to-notification-to-operations acceptance. Phase 11 alarm occurrence-count engine is also `PHASE_11_COMPLETE` as of 2026-07-21 because the combined manual sensor-flow acceptance verified counter, trigger and shared `AlarmEvent` behavior end to end. Phase 10 Company Portal scope and management completion remains `PHASE_10_COMPLETE` after automated verification and manual browser acceptance. Phase 9 alarm-levels, fault filters and authoritative monitoring classification remains `PHASE_9_IMPLEMENTED_AUTOMATED_VERIFIED_LIVE_PENDING` until live cmd 4 and cmd 5 hardware verification passes. Phase 8 device provisioning remains complete, including live ESP32 verification with selected gateway `0300`, command `160b3e5c-139d-479b-8535-a82f25f95b02`, and nodes `100`, `101` and `102`.

## Current repository status

- 2026-12-15 native app push: the Smart Guard app registers Expo push tokens at
  `/company/notifications/app-push/devices`, and stored alarm notifications are mirrored to app
  installations through the Expo push service next to Web Push (DEC-2026-12-15-02). Forward
  migration `20261215120000_app_push_devices`; the app needs a new build with Firebase/FCM.
- 2026-12-15 gateway connectivity: gateway heartbeats on `GATE_PUB` now refresh
  `Gateway.lastSeenAt`, and gateways count as online for 15 minutes after their last message
  (nodes keep five minutes), so connected gateways with sleeping door nodes or no nodes no longer
  show offline (DEC-2026-12-15-01). No schema or firmware change.
- 2026-12-03 default role alignment: the `site_manager` and `building_manager` company role
  templates and every existing company copy include `notifications.view`, matching blueprint 6.2,
  so position-based alarm recipients get in-app and phone notifications (DEC-2026-12-03-01).
  Forward data migration `20261203090000_default_manager_notifications_view`; Viewer unchanged.
- 2026-12-02 auto login: reopening the browser or installed web app restores the existing
  30-day refresh session instead of showing the login form, and the login form preselects the login
  type used last on the device (DEC-2026-12-02-01). No API, cookie or schema change.
- 2026-12-02 Web Push field readiness: in-app browsers (KakaoTalk, NAVER, LINE, Instagram,
  Facebook, Android WebView) show an "open in browser" notice on login and in both portals; the
  Company shell reminds capable devices without a subscription (dismissible for three days) and
  re-binds an existing device subscription to the signed-in user whenever the app opens.
- 2026-12-01 phone alarm notifications: Company users can enable Web Push per device on
  `/company/notifications`; stored IN_APP/WEB_PUSH alarm notifications are mirrored to every
  subscribed device with a server-rendered localized message and a test-send action
  (DEC-2026-12-01-02). Forward migration `20261201120000_web_push_subscriptions`; production
  needs the `WEB_PUSH_*` VAPID values before it is enabled.
- 2026-12-01 monitoring order and web dev fix: Admin/Company monitoring node lists are ordered
  by risk (danger, warning, caution, offline, unconfigured, safe, then node number; see
  DEC-2026-12-01-01). The Vite dev server pre-bundles the CommonJS `@gss-iot/contracts` build,
  fixing the blank dev/Playwright shell present since 2026-08-04, and CI web-smoke runs only
  `bootstrap.spec.ts`.
- 2026-11-24 security-office gateway linkage: `SECURITY_OFFICE_GATEWAY` devices now mirror the
  highest caution/warning/danger state of every eligible node in their construction site (Area)
  through system-originated cmd 3 commands (levels 1/2/3, clear = `alarmActive=false`,
  `alertLevel=0`). Commands are published only on activation, escalation and clear so the office
  device button can silence locally. See DEC-2026-11-24-01. No migration or seed change.
- 2026-07-30 bilingual product pass: Korean is the deterministic default and English is a persisted
  header selection in both portals. Typed 1,026-key catalogs, explicit locale formatters, localized
  API-code fallbacks, template-snapshot notifications, locale-snapshotted CSV/XLSX output,
  permission/node-type display mappings, audit automation and responsive Playwright evidence are
  implemented without changing routes, DTOs, RBAC/scope, MQTT, alarm counting or archive behavior.
- Targeted 2026-07-28 alarm/organization upgrade: ordinary Alarm Rule/Policy Delete is now an
  evidence-safe archive that stops evaluation/delivery without cascading alarm, trigger,
  notification, delivery or audit history. Alarm and Notification lists support atomic scoped bulk
  archive (resolved-only for events). Policy management now has complete operational columns and a
  detail/action drawer. Company/Admin Construction Site and Building cards use a shared
  domain-specific responsive presentation.
- Database upgrade: forward migration `20260728110000_alarm_rule_policy_archive` adds nullable
  archive actor/time fields and active-list indexes to Alarm Rules and Recipient Policies.
  Production order is migrate → API → Web.
- Targeted 2026-07-27 lifecycle/UI correction: Admin and Company navigation keep an invisible but
  operable vertical scrollbar; Node Day history uses a real Mantine calendar and preserves local-day
  UTC half-open ranges in both portals. Gateway/Node Delete now blocks only active operations,
  hard-deletes pristine inventory and retires history-bearing inventory. Company users can remove
  the final saved Position assignment, recipient policies can be edited through the existing PATCH
  APIs, and Position dependency counts guide operators to an evidence-safe hard delete or archive.
- Database correction: forward migration
  `20260727220000_device_retirement_position_archive` adds only Position archive actor/time fields
  and an active-list index. Production order is migrate → API → Web; no `db push` is permitted.
- Application source: NestJS API keeps separate GSS Admin and Company JWT contexts, active-user
  enforcement, permission resolution, decorators and scope guards. Browser sessions now use
  cookie-only short-lived access JWTs plus PostgreSQL-backed one-time rotating refresh sessions,
  double-submit CSRF and credentialed allowlisted CORS.
- Database schema: Prisma RBAC, organization hierarchy, scope-access foundation, Phase 4 device history migration `20260714170000_device_inventory_assignments`, Phase 5 command migration `20260715120000_gateway_command_outbox`, Phase 6 monitoring migration `20260715150000_phase_6_monitoring_realtime`, Phase 8 provisioning migration `20260716120000_phase_8_device_provisioning`, Task 09 migrations `20260722120000_task_09_provisioning_modes` and `20260722121000_task_09_reusable_provisioning_assignment_links`, and the later Phase 9/11/12 migrations are present. The Phase 13 report migrations `20260721150000_phase_13_report_foundation`, `20260721153000_phase_13_report_audit_date_index` and `20260721160000_phase_13_report_storage_cleanup` were applied and verified on the prepared isolated `gss_iot_v3_e2e` schema; the shared `public` schema remains pending until the normal deploy command is run.
- Seed: permission catalog, default GSS/company roles, canonical node types and environment-configured active GSS super admin seeded idempotently.
- Frontend: only the non-sensitive auth context name is retained in `localStorage` (auto login,
  DEC-2026-12-02-01; earlier releases used `sessionStorage`); access/refresh
  credentials remain in HttpOnly cookies. The app restores full sessions from `/auth/gss/me` or
  `/auth/company/me`, performs one single-flight refresh and one retry after a 401, preserves
  separate route contexts, and reconnects Socket.IO with credentialed cookies.
- Phase 3 API: guarded GSS Admin and Company endpoints manage companies, areas, buildings, storage-key image records, company users, company-owned roles, direct permissions, area/building access and scoped position assignments. Critical mutations write audit logs inside their database transactions.
- Phase 3 maintenance: company-owned default role provisioning is idempotent for new and existing companies. The approved default keys are `platform_manager`, `site_manager`, `building_manager`, `viewer` and `no_permission`; GSS Admin role listing backfills missing default roles before returning them to the company-user create form.
- Phase 3 UI: Admin company creation creates the initial platform manager; Company routes now render scoped area/building lists plus company-user and role management views using the shared Phase 2 shell and UI primitives.
- Phase 4 API: guarded GSS Admin endpoints manage node types, gateway inventory, node inventory, company-device assignment, gateway-building assignment and node-gateway assignment. Company endpoints expose company, area and building scoped device snapshots. Critical create, update, assign, unassign and move operations write audit logs.
- Phase 4 UI: Admin `/admin/devices` renders gateway/node inventory tables, create dialogs and permission-wrapped assignment actions. Company `/company/devices` renders assigned gateways and nodes through the shared shell.
- Phase 5 API: guarded GSS Admin endpoints list, inspect, create, retry, cancel and expire GatewayCommands. Commands are persisted before publish and all publish, acknowledgement, retry, expiration and cancel transitions are audited.
- Phase 5 MQTT: `MQTT_ENABLED=false` keeps local/test runs broker-free; `MQTT_FAKE_ACK=true` simulates publish acknowledgement for E2E and smoke tests. Real broker connection uses validated broker URL, client id, optional credentials, topic base and publish/command timeouts.
- Phase 5 UI: Admin `/admin/gateway-commands` renders the command list, status badges, payload/response detail drawer, retry and cancel actions behind `mqtt-commands.view/manage`.
- Phase 6 API: additive migration `20260715150000_phase_6_monitoring_realtime` adds `SensorReading`, `LatestNodeState` and `SensorReadingStatus`. GSS and Company monitoring endpoints return scoped building overview, node-type latest states and paginated sensor history using `monitoring.view`.
- Phase 6 MQTT: sensor subscriptions cover legacy `GATE_PUB`, `GATE_ANG` and `GATE_FORM` topics. Payload normalization supports door, angle and gangform/vertical naming, validates active gateway/node/company/building assignments and deduplicates packet/message/sequence/measured-time keys.
- Phase 6 Realtime: Socket.IO joins require authenticated active users, `monitoring.realtime` and company building scope where applicable. Rooms are server-created as building/node-type scoped names, and normalized node-state events emit only after reading persistence and latest-state upsert.
- Phase 6 UI: Company monitoring starts at scoped building selection, enters through the three preserved legacy node-type image cards, shows latest value/status/gateway context/value age, keeps last known values across disconnects and displays paginated node history.
- Phase 7 UI: Admin `/admin/companies/:companyId`, `/admin/companies/:companyId/sites`, `/admin/companies/:companyId/buildings`, `/admin/companies/:companyId/users` and `/admin/companies/:companyId/devices` are explicit deep-link-safe routes. The company detail flow shows profile/status, platform managers, construction sites, buildings and assigned gateways/nodes, with create/edit/deactivate actions wrapped in existing permissions and backed by existing guarded APIs.
- Phase 8 API: `REGISTER_NODES` GatewayCommands create a relational `NodeGatewayProvisioningRequest` with per-node items. Successful strict ACK applies active `NodeGatewayAssignment` rows in the ACK transaction; negative ACK, malformed/no-success response, pending/offline, failed, expired, cancelled, duplicate and late responses do not create false active assignments.
- Phase 8 MQTT: Gateway response parsing accepts only documented explicit success values, including the live legacy `{ "cmd": 2, "resp": "success" }` acknowledgement shape at parser level, and preserves raw response payloads. The final stored/published payload for `cmd 2/3/4/5` includes `requestId = GatewayCommand.id`; retries reuse the same id/requestId. Live firmware responses for `cmd 2/3/4/5` now include `cmd` and echo `requestId` when supplied; legacy no-requestId fallback remains supported. Response correlation prefers exact requestId, rejects unknown/malformed/wrong-gateway/wrong-cmd request IDs without fallback, and supports strict legacy gateway-serial-plus-cmd matching only when no requestId is present and exactly one eligible command exists. Cmd 2 register-node and cmd 5 fault-filter adapters convert database string node numbers to safe JSON integers before publish, reject invalid or numerically duplicated node numbers before command persistence, and preserve requested node order. Runtime observability logs disabled mode, sanitized connection lifecycle, subscription success, publish success/failure, raw `GATE_RES` debug payloads, malformed sensor debug payloads and normalized gateway response matching without exposing MQTT credentials.
- Phase 8 UI: Admin `/admin/devices` uses company, building, actively assigned gateway, node type and eligible node selectors for MQTT provisioning. Raw node-to-gateway UUID assignment is removed from the UI; unassign remains explicit DB history only until a hardware unregister/sync command is confirmed.
- Task 09 provisioning: Admin `/admin/devices` requires explicit APPEND/REPLACE mode, previews current/selected/final membership and warns about REPLACE removals. The API persists mode and selected/final membership, serializes nonterminal requests per gateway/node type, and applies retained/created/ended assignment history only after a strict cmd 2 ACK.
- Task 10 monitoring presentation: Company node-type monitoring now supports a persisted TABLE/CARD latest-state view, reusable door and angle/gangform cards, accessible T-shaped status indicators and a selected-node bounded detail drawer with history charts/recent readings. Realtime state updates and dedicated alarm-level/fault-filter tabs remain unchanged; the detail drawer has no fault-filter action.
- Task 11 Admin monitoring: `/admin/monitoring` now has global permission-guarded options and aggregate summary read models, company/site/building cascades, severity/gateway freshness summaries, legacy node-type cards, shared latest-state/detail views and selected-room realtime cleanup. Admin monitoring uses global GSS context and does not reuse Company scope guards.
- Task 12 UX consistency: shared page headers wrap actions, data tables support accessible names/captions within Mantine scroll containment, the mobile navigation drawer closes after selection, and global focus-visible styling is enabled. Representative login, protected redirect, legacy-card and narrow-viewport smoke checks pass. The contracts package build now emits ES modules matching its declared consumer boundary; no API/business behavior changed.
- Task 13 final regression: full API E2E (64), web unit (58), web E2E (4), UI unit (8), typecheck, lint, build, format and diff checks passed. The acceptance checklist records public desktop/mobile browser observations, automated protected auth/RBAC/scope evidence, deferred authenticated all-route visual review and pending live ESP32 cmd 4/cmd 5 verification honestly. No Phase 14 work started.
- Phase 8 observability UI: Admin `/admin/gateway-commands` shows a protected MQTT status block backed by `GET /admin/gateway-commands/mqtt-status`, including enabled/connected state, broker host, client id, subscribed topic filters and last connected/message/publish/error timestamps. MQTT username and password are never returned by the API or rendered in the UI.
- Phase 9 API: guarded GSS Admin and Company endpoints manage building/node-type alarm levels, per-gateway application status, gateway/node-type/node fault filters and failed configuration command retry using existing `alarm-levels.view/manage` permissions plus Company building scope.
- Phase 9 MQTT: cmd 4 and cmd 5 are created only through the existing `GatewayCommand` outbox. Final payloads contain `requestId = GatewayCommand.id`; retries reuse the same requestId; strict ACK side effects update applied alarm-level/fault-filter state only for exact successful responses.
- Phase 9 monitoring: angle/gangform payload status is diagnostic only. Backend classification uses `max(abs(angleX), abs(angleY))`, inclusive configured thresholds, explicit `UNCONFIGURED` for missing configuration and `faultFiltered=true` evidence for ACK-applied filtered nodes. Door remains `doorChk` safe/danger.
- Phase 9 UI: Company monitoring node-type pages include permission-aware alarm-level and fault-filter tabs with threshold validation, enabled/disabled control, per-gateway command status, filtered node selection grouped by gateway and retry for failed commands.
- Phase 9 maintenance: legacy per-gateway + node-type alarm enable/disable is implemented through the existing cmd 4 GatewayCommand outbox. Thresholds remain canonical at building + node type, while `GatewayAlarmLevelApplication` tracks desired/applied enabled state per gateway and node type.
- Phase 10 API: Company role update/delete, position update, inactive-position assignment rejection, canonical role/position key normalization, duplicate direct/scope assignment validation and read-only effective-access preview are implemented on top of the existing Company RBAC/scope schema.
- Phase 10 maintenance: Company management read endpoints now use authenticated company-user context plus effective permissions instead of hidden platform-manager identity checks. The platform-manager owner policy remains in protected management mutations and last-platform-manager lockout checks.
- Phase 10 UI: Company `/company/roles` has a permission editor and protected custom-role deletion; `/company/users` has create/edit flows for role, active status, contact, direct allow/deny permissions, site/building scope, CompanyPosition assignments and effective-access preview.
- Phase 10 routes: Company `/company/areas/:areaId`, `/company/buildings/:buildingId` and `/company/buildings/:buildingId/plan` render functional detail/metadata workflows using existing scoped APIs. Area/building base detail loads are independent from optional assigned-user/device panels, and optional 403 responses no longer replace the whole page. Building plan remains provider-neutral storage-key metadata until the production storage decision is resolved.
- Phase 11 schema: additive migration `20260719120000_phase_11_alarm_occurrence_engine` adds `AlarmRule`, `AlarmRecipientPolicy`, `AlarmCounterState`, `AlarmEvent` and immutable `AlarmPolicyTrigger` with check constraints, active uniqueness, counter uniqueness and trigger idempotency.
- Phase 11 evaluator: existing MQTT monitoring ingestion now persists unique `SensorReading`, upserts `LatestNodeState` and evaluates occurrence counters in one serializable PostgreSQL transaction with bounded retry. The evaluator uses Phase 9 classification evidence, `SensorReading.receivedAt` as the count clock, `GatewayAlarmLevelApplication.desiredEnabled` as backend intent and active assignment provenance row IDs.
- Phase 11 APIs: guarded GSS Admin and Company endpoints manage alarm rules and recipient policies and expose read-only counter/event/trigger foundations through `alarm-rules.view/manage` and `alarms.view`; Company endpoints enforce same-company and building scope in the backend.
- Phase 11 boundary: occurrence counting still owns SensorReading classification consumption, counters, `AlarmEvent`, `AlarmPolicyTrigger` and internal trigger events. Combined manual sensor-flow acceptance passed on 2026-07-21.
- Phase 12 schema: migrations `20260720120000_phase_12_notifications_alarm_operations` and `20260720120100_phase_12_notification_tables` add `ACKNOWLEDGED`, `MANUAL_RESOLVE`, trigger dispatch state, `AlarmNotification` and `AlarmDeliveryLog`.
- Phase 12 backend: `AlarmPolicyTrigger` dispatch is durable DB-backed with startup reconciliation, CompanyPosition/scope recipient resolution, in-app delivery, unconfigured external-provider skip, sanitized delivery logs, alarm acknowledge/resolve actions and notification inbox APIs.
- Phase 12 realtime: Socket.IO `notifications:join` authenticates the token, checks `notifications.view` and derives `company-user:{id}` or `gss-admin:{id}` rooms server-side.
- Phase 12 UI: Admin and Company `/alarms`, `/alarms/:alarmId`, `/alarm-rules` and `/notifications` pages are implemented. The shell bell calls notification APIs only for users with `notifications.view`.
- Phase 12 maintenance: the `/company/alarm-rules` manual pre-check exposed a create-rule modal crash when typing the Name field. The shared Admin/Company rule form now uses an isolated local rule draft, reads input values synchronously before state updates, trims/validates the human-readable `AlarmRule.name`, contains API errors inside the modal, resets cleanly on reopen and prevents required selector deselection. `AlarmRule.name` remains display-only; rule identity and evaluation scope remain database id plus building, node type and severity.
- Phase 12 manual closeout: live testing verified CompanyPosition + scope recipient resolution; Site Manager and Platform Manager policies generated independent notifications according to their own count/interval settings; multiple eligible policy triggers produced multiple notifications while one continuous unsafe node episode reused one shared `AlarmEvent`; alarm detail showed separate Triggers and Notifications tabs; Site Manager acknowledge updated the shared event and Platform Manager saw the acknowledged state; unsafe resolve was rejected without changing the event to `RESOLVED`; safe-state automatic resolution worked; manual resolve also worked after SAFE; and the counter/notification/shared-event flow passed end to end.
- Phase 13 first task: shared Admin/Company alarm detail now propagates safe 4xx backend messages, shows localized inline mutation errors for unsafe resolve and other alarm actions, preserves the current alarm state on failure, resets mutation/loading state and prevents duplicate action submissions.
- Phase 13 report foundation and processing: additive migrations `20260721150000_phase_13_report_foundation`, `20260721153000_phase_13_report_audit_date_index` and `20260721160000_phase_13_report_storage_cleanup` add the approved report lifecycle/export metadata, audit date index and `storageDeletedAt` cleanup marker. The ReportsModule provides separate Admin/Company list/detail/request/download endpoints, validates report filters and bounded date ranges, derives Company scope from authenticated context, keeps view/export permissions separate, hides storage keys, rejects expired/out-of-scope/deleted-object downloads without file metadata and audits successful downloads. Scoped database generators cover company/site/building summaries, device inventory/assignment history, latest gateway/node monitoring, bounded sensor history, alarm evidence, MQTT/GatewayCommand history and GSS audit history. A normalized dataset feeds safe UTF-8 CSV and XLSX generation; `ReportJobProcessorService` conditionally claims pending jobs, prevents duplicate workers, creates one export on success and records redacted failure summaries/system audit rows. `ReportWorkerService` polls with validated bounded settings, prevents overlapping ticks, handles shutdown and calls the existing processor; `ReportExportCleanupService` deletes expired storage idempotently and preserves database history. Memory/local/S3-compatible storage selection is validated by environment, with private backend-authorized downloads. Admin/Company report pages and the approved dashboard recent-job/status integration are implemented and focused-tested; browser acceptance passed on 2026-07-21. Phase 13 is complete, while production S3 execution, standalone worker deployment/manifests and long-term retention remain deferred Phase 14 work.
- Shared UI: `packages/ui` exports the normalized GSS Mantine theme, page header, data table/pagination footer, status badge, universal states and node-type selection card primitives.
- Runtime configuration: API CORS is environment-driven through `CORS_ALLOWED_ORIGINS`; local development defaults support both `http://localhost:5173` and `http://127.0.0.1:5173`. Auth remains bearer-token based with no login cookies.
- CI: template only
- Quality gates: frozen install, format, lint, typecheck, unit tests, build, API E2E, browser E2E, combined E2E, Prettier check and `git diff --check` pass. `git diff --check` reports only Git line-ending warnings on Windows.
- Architecture blueprint: available
- UI/UX specification: available
- Legacy source archives: available
- Legacy source inventory and preserved node assets: verified
- Custom Codex skill: available

## Verified decisions

- New greenfield monorepo; legacy project is reference only.
- Backend: NestJS + TypeScript.
- Database: PostgreSQL + Prisma.
- Prisma: `prisma` and `@prisma/client` pinned to `6.19.0`.
- Frontend: React + Vite + TypeScript.
- Workspace TypeScript: root solution project references buildable workspace outputs; apps consume shared packages through package exports.
- Primary UI system: Mantine + Tabler icons using Parfumbox admin patterns.
- Colors: normalized GSS palette.
- Realtime: Socket.IO.
- MQTT: durable GatewayCommand outbox.
- RBAC: separate GSS Admin and Company contexts.
- Device provisioning: active node-gateway assignment follows successful physical `cmd=2` acknowledgement.
- Alarm: caution/warning/danger occurrence-count model.
- Alarm occurrence: Phase 11 trigger foundation uses `AlarmPolicyTrigger` as the bridge to Phase 12 delivery.
- Alarm notification dispatch: `AlarmPolicyTrigger` dispatch fields are the durable source of truth; the internal event is only a wake-up signal.
- Alarm lifecycle: `ACKNOWLEDGED` remains active and later unsafe policy cycles keep counting; manual resolve rejects while latest state is still unsafe under active assignment and enabled alarm intent.
- Alarm classification: angle/gangform use `max(abs(angleX), abs(angleY))`; thresholds are building + node type; missing config is `UNCONFIGURED`; calibration is deferred.
- Alarm hardware enablement: building-level alarm save enables the selected node type on every active building gateway; selected-gateway toggles can temporarily disable/re-enable one gateway + node type without changing thresholds or other gateways/node types.

## Open decisions

- Security-office gateway: whether the device reports its local button press over MQTT, and live
  cmd 3 payload/ACK verification on a real office gateway.
- Exact SMS/Telegram/email/web-push providers, credentials and SLA rules for real external delivery.
- Production hosting and storage provider; production S3 execution and deployment acceptance are deferred to Phase 14.
- Physical SensorReading purge job, PostgreSQL partition interval and archival implementation after the Phase 6 default 180-day retention target; deferred to Phase 14.
- Whether company can edit position catalog or only assign seeded positions.
- Legacy data migration cutoff and coexistence window.
- Object-storage provider and browser-to-provider transfer mechanism for `BuildingPlanImage.storageKey`. Phase 3 persists and audits image metadata only; no unapproved local or cloud provider adapter was introduced.
- Exact hardware unregister/remove-node or full replacement command for physical node unassignment.
- Phase 9 live hardware verification for one selected gateway: building cmd 4 fan-out, selected gateway/node-type disable and re-enable, cmd 5 numeric-node success ACK, exact requestId desired/applied state and duplicate ACK idempotency. Gateway `0300` may be selected if still intended and available, but it is not an architecture constant.
- Phase 13 reports, dashboards and approved legacy parity are complete. The unsafe-resolve UI carryover, backend/database report foundation, bounded scoped report generators, claim-safe processing, configurable internal worker, provider-selected storage, expiration cleanup, Admin/Company report pages and approved dashboard recent-job/status integration are implemented, automated-verified and browser-accepted. Undocumented legacy report layouts and obsolete direct-file behavior remain deferred rather than guessed.

## Verification record

The API entry point and E2E setup load `apps/api/.env` through `dotenv/config`. The verified redacted target is `postgresql://<redacted>:<redacted>@localhost:5432/gss_iot_v3?schema=public`, and `current_database()` returned exactly `gss_iot_v3`.

The database-backed integration suite is `apps/api/test/e2e/health.e2e-spec.ts` and `apps/api/test/e2e/rbac.e2e-spec.ts`. It verifies Prisma-backed API startup plus GSS super-admin bypass, inactive-user rejection, missing-permission rejection, same-company cross-building scope denial, cross-company scope denial, and GSS-token rejection on company endpoints. No standalone integration-test script is configured.

Phase 2 UI verification includes `packages/ui/test/theme.spec.ts`, `packages/ui/test/node-type-card.spec.tsx`, `apps/web/src/test/App.spec.tsx`, `apps/web/src/test/rbac.spec.ts` and `apps/web/e2e/bootstrap.spec.ts`. The browser suite verifies the public `/phase-2/demo` route renders all three legacy node-type images and captures a non-empty node-card screenshot buffer.

Phase 3 verification includes `apps/api/test/e2e/rbac.e2e-spec.ts`. It now covers GSS creation of a company and platform manager, Company platform-manager area/building mutations, foreign-company position-scope rejection, GSS-only direct-permission rejection, last platform-manager self-deactivation rejection, and audit-log creation.

Phase 4 verification includes `apps/api/test/e2e/devices.e2e-spec.ts`. It covers authorized GSS device inventory creation and assignment, missing permission, direct deny, inactive company user login rejection, company/area/building scope denial, cross-company assignment rejection, validation errors, gateway/node move history, super-admin bypass and audit-log creation. Combined E2E was run against a temporary PostgreSQL schema so fixture cleanup did not touch normal development seed data.

Phase 5 verification includes `apps/api/test/gateway-commands.spec.ts` and `apps/api/test/e2e/gateway-commands.e2e-spec.ts`. It covers topic generation, typed payload adapters, transition validation, malformed MQTT payload handling, MQTT-disabled and fake-ack modes, GSS command permissions, direct deny, inactive user, invalid gateway and payload validation, persisted-before-publish command creation, fake publish acknowledgement, retry, cancel, expiration, super-admin bypass and GatewayCommand audit logs.

Phase 6 verification includes `apps/api/test/monitoring.spec.ts`, `apps/api/test/e2e/monitoring.e2e-spec.ts` and `apps/web/src/test/monitoring.spec.tsx`. It covers door/angle/gangform parser normalization, malformed/mismatched payload rejection, valid reading persistence, latest-state upsert, duplicate message dedupe, building/node-type filtering, paginated history, company scope denial, cross-company denial, authorized Socket.IO room join, unauthorized room rejection, correct-room realtime emission and the Company monitoring card route.

Phase 7 verification includes `apps/web/src/test/auth-routing.spec.tsx`. It covers GSS login -> Companies -> Open -> company detail without login redirect, authenticated deep-link/session restoration, expired stored session cleanup and login redirect, authenticated unknown admin route NotFound, missing permission Forbidden and wrong-context portal denial. Phase 7 reuses the existing backend E2E coverage for `/auth/gss/me`, `/auth/company/me`, GSS-token rejection on company endpoints and protected organization/device APIs; no backend API or schema change was required.

Phase 8 verification includes `apps/api/test/gateway-commands.spec.ts`, `apps/api/test/e2e/gateway-commands.e2e-spec.ts`, updated `apps/api/test/e2e/devices.e2e-spec.ts` cleanup/expectations, `apps/web/src/test/devices.spec.tsx` and `apps/web/src/test/gateway-commands.spec.tsx`. It covers strict response parsing, legacy `resp: "success"` and `resp: "fail"` parsing, requestId payload stamping for cmd 2/3/4/5, retry requestId reuse, exact requestId success/failure, malformed/unknown/wrong-gateway/wrong-cmd requestId rejection without fallback, strict legacy no-requestId matching, ambiguous legacy no-op behavior, fast ACK before SENT, numeric cmd 2/cmd 5 node-array MQTT wire payloads, invalid and numerically duplicated node-number rejection before command persistence, successful cmd 2 ACK assignment creation, cmd 2 mismatch failure without assignment, pending/offline no-assignment state, negative ACK failure, expiration/cancellation/late ACK no-op behavior, duplicate ACK idempotency, retry without duplicate assignment, cross-company rejection, wrong-building rejection, mixed node-type rejection, already-assigned node rejection, super-admin/permission behavior, selector-based Admin provisioning UI, MQTT disabled/connected/disconnected status, subscription status, publish success/failure state, protected sanitized MQTT status API and MQTT status UI rendering.

Phase 8 live hardware verification completed on 2026-07-18 with selected gateway `0300` and acknowledged `GatewayCommand` `160b3e5c-139d-479b-8535-a82f25f95b02`. The stored/published `cmd=2` payload was `{"cmd":2,"nodes":[100,101,102],"nodeType":2,"numNodes":3,"requestId":"160b3e5c-139d-479b-8535-a82f25f95b02"}`. The ACK payload was `{"cmd":2,"resp":"success","nodes":[100,101,102],"nodeType":2,"numNodes":3,"requestId":"160b3e5c-139d-479b-8535-a82f25f95b02"}`. DB and protected Admin API verification confirmed nodes `100`, `101` and `102` each have exactly one active `NodeGatewayAssignment`, all point to gateway `0300`, every `sourceCommandId` equals the acknowledged command id, duplicate active assignment groups equal `0`, and audit side effects are idempotent with one `gateway-command.acknowledge` audit and one `node-gateway-provisioning.apply` audit.

Phase 6 final commands passed: `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`, `pnpm --filter api exec prisma migrate deploy`, `pnpm --filter api exec prisma migrate status`, two runs of `pnpm --filter api exec prisma db seed` and `git diff --check`. `git diff --check` reported only Git line-ending warnings on Windows.

Phase 7 final commands passed: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build` and `git diff --check`. `git diff --check` reported only Git line-ending warnings on Windows.

Phase 8 automated verification commands passed on 2026-07-18: `pnpm format`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`, `pnpm --filter api exec prisma generate`, `pnpm --filter api exec prisma migrate deploy`, `pnpm --filter api exec prisma migrate status`, `pnpm --filter api exec prisma db seed` and `git diff --check`. `git diff --check` reported only Git line-ending warnings on Windows.

Phase 9 automated verification currently includes passing `pnpm format`, `pnpm typecheck`, `pnpm test` and `pnpm test:e2e`. API E2E applied migration `20260718120000_phase_9_alarm_levels_fault_filters` to the isolated E2E schema without reset. Live hardware verification is pending and Phase 9 must not be marked complete until real cmd 4 and cmd 5 ACK evidence is recorded.

Phase 10 automated verification includes passing `pnpm typecheck`, `pnpm test` and `pnpm test:e2e` on 2026-07-19 before the final full command set. API E2E now covers custom role create/update, GSS-only permission rejection, cross-company role mutation denial, direct deny effective preview, site-inherited building preview, inactive-position assignment rejection, non-platform-manager read access for users/roles/positions, scoped area/building detail access, missing permission, missing scope, sibling scope and cross-company denial, last-platform-manager self-lockout, no-permission protected API denial and inactive existing-token rejection. Web unit tests cover role permission editor mutation, no-permission sidebar filtering, building-plan metadata add flow, optional area/building detail queries, optional users 403 partial rendering and users/roles pages driven by explicit view permissions.

Phase 10 manual browser acceptance passed on 2026-07-19. Manual results confirmed: custom scoped user can open assigned Area detail; custom scoped user can open inherited Building detail; `site_manager` can open assigned Area and Building details; the previous optional `/company/users` 403 full-page failure is fixed; monitoring and scoped resource filtering still work; Company Users renders for a non-platform-manager with `company-users.view`; Company Roles renders for a non-platform-manager with `company-roles.view`; area/building detail does not request `/company/users` when `company-users.view` is absent; `no_permission` users retain only authenticated base access and protected APIs/pages remain forbidden; inactive-user existing sessions are rejected; last active platform-manager lockout protection remains enforced.

Phase 11 automated verification includes `apps/api/test/e2e/alarms.e2e-spec.ts`. It covers count 3 / interval 180 receivedAt timeline, exact boundary, ineligible history-only readings, trigger at count 3, post-trigger next-cycle behavior, duplicate MQTT dedupe for count 1 / interval 0, safe reset, fault-filter reset, desired-disabled reset, no GatewayCommand side effect and guarded Admin/Company rule API access. Full final verification command results are recorded in the task handoff.

Phase 12 automated verification extends `apps/api/test/e2e/alarms.e2e-spec.ts` for in-app notification dispatch, delivery log creation, unread/read APIs, acknowledgement, unsafe manual resolve rejection, safe-state auto-resolve while acknowledged and deterministic provider retry/terminal failure without duplicate notifications. Phase 12 also passed `pnpm --filter api exec prisma validate`, `pnpm --filter api exec prisma generate`, `pnpm --filter api exec prisma migrate deploy`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and the focused alarm E2E during implementation.

Phase 12 maintenance verification on 2026-07-21 added `apps/web/src/test/alarm-rules.spec.tsx` and passed the focused run `pnpm --filter web exec vitest run src/test/alarm-rules.spec.tsx --reporter=verbose`. It covers the Company manual rule-create path, no pre-save `/company/alarm-rules` POST while typing Name, selector stability, successful trimmed payload, modal validation/API error containment, clean reopen and the shared Admin alarm-rule form.

Phase 13 first-task verification added `apps/web/src/test/alarm-operations.spec.tsx` and passed the focused web run. It covers Company unsafe resolve rejection with the backend conflict message, unchanged `OPEN` state, loading reset and duplicate-submit prevention, plus successful `RESOLVED` state application in the shared Admin interface.

Phase 13 report verification covers the report formatter, storage, worker and configuration unit suites plus `apps/api/test/e2e/reports.e2e-spec.ts` against the isolated `gss_iot_v3_e2e` schema. It covers CSV escaping/formula protection, XLSX package metadata, local/memory/S3-compatible storage behavior, safe key handling, disabled/enabled bounded worker cycles, overlap prevention, shutdown cleanup, every approved report type, database-level company/site/building scope, cross-company rejection, Admin/Company endpoint separation, concurrent claim prevention, `PENDING -> PROCESSING -> COMPLETED`, generation failure to `FAILED`, safe retry behavior, expired download rejection, idempotent expired-export cleanup, successful download/generation/cleanup audit creation, inactive-user rejection and non-disclosing cross-company download denial. Prisma format/validation, client generation and API build-source compilation also passed.

Phase 13 browser acceptance was recorded on 2026-07-21. GSS Admin `/admin/reports` and Company `/company/reports` worked; jobs were observed moving from `PENDING` to `READY`/`COMPLETED`; CSV and XLSX generation/download, polling/lifecycle updates and dashboard recent-report summaries/links worked. Generated files were verified in the API local data/report storage directory and were downloadable through the authorized application flow. Permission and scope cases not directly evidenced by that browser session remain supported only by the focused web/API automated tests named in `docs/quality/PHASE_13_MANUAL_ACCEPTANCE_CHECKLIST.md`.

Phase 12 maintenance final verification on 2026-07-21 passed `pnpm format`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`, `git diff --check` and the focused alarm-rule test. `git diff --check` reported only Windows line-ending warnings; `pnpm build` reported only the existing Vite large-chunk warning; E2E reported only Prisma deprecation/update notices.

Phase 11/12 manual acceptance passed on 2026-07-21. Manual results confirmed: Alarm recipient resolution through CompanyPosition and scope worked; a scoped Site Manager received notifications through the CompanyPosition policy; the Platform Manager policy independently generated notifications according to its own occurrence-count and interval configuration; multiple eligible policy triggers created multiple notifications while one continuous unsafe node episode used one shared `AlarmEvent`; alarm detail correctly showed separate Triggers and Notifications tabs; acknowledgement by the Site Manager updated the shared `AlarmEvent`, and the acknowledged state was also visible to the Platform Manager; resolve was correctly rejected while the node remained in `DANGER`; rejected unsafe resolve did not incorrectly change the alarm to `RESOLVED`; when the node returned to `SAFE`, automatic alarm resolution worked; manual resolve also worked after the node was `SAFE`; and the counter/notification flow plus shared `AlarmEvent` behavior were manually verified end to end.

API, web, contracts, config and UI unit suites, API E2E, lint, typecheck, build and browser E2E pass through the last recorded full verification. Phase 11 final full verification is tracked separately in the task handoff.

Runtime CORS verification covers `http://localhost:5173`, `http://127.0.0.1:5173`, unknown-origin rejection, GSS login followed by `/auth/gss/me`, company login CORS behavior and no-cookie bearer-token responses.

## Next action

Phase 11, Phase 12 and Phase 13 are complete. Phase 13 closeout covers the approved report pages, dashboard recent-job/status integration, local private storage verification, CSV/XLSX generation and download, lifecycle polling, expiration and cleanup. Do not start Phase 14 in this task. Production S3 execution, standalone production worker deployment, deployment manifests/rollback and long-term sensor retention/partitioning/archival/purge are deferred Phase 14 work; no production execution is claimed. Complete Phase 9 live hardware verification separately before marking Phase 9 complete.

## Pre-Phase-14 refactor wave

The 3rd-step execution folder started on 2026-07-22 with `PHASE_13_COMPLETE` preserved and `PHASE_14_NOT_STARTED` preserved. Task 02 preflight confirmed the ten approved source-map requirements remain applicable and re-confirmed the current gaps in `apps/web/src/app/router.tsx`, `apps/web/src/features/shell/PortalLayout.tsx`, `apps/web/src/features/dashboard/DashboardPages.tsx`, `apps/web/src/features/devices/AdminDevicesPage.tsx`, `apps/api/src/modules/devices/` and `apps/api/src/modules/gateway-commands/`. The two read-only reference archives and all named legacy reference files were verified in an untracked temporary extraction directory. The execution plan and acceptance checklist are `docs/refactor/PRE_PHASE_14_REFACTOR_PLAN.md` and `docs/quality/PRE_PHASE_14_REFACTOR_ACCEPTANCE_CHECKLIST.md`.

Task 02 made no product code, Prisma schema, migration, seed, Phase 13 behavior, or Phase 14 behavior change. Task 03 then added the shared GSS semantic/layout/typography tokens, dashboard/action/realtime primitives, translated grouped permission-filtered navigation, restrained shell surfaces and the accessible mobile navigation label. Task 04 added authenticated Admin/Company Welcome and view-only profile routes, safe role/company/active/phone/last-login session metadata, permission-filtered quick links, a responsive account menu and a permission-gated notification bell with truthful connecting/connected/reconnecting/offline state. Task 05 added bounded `/admin/dashboard/summary` and `/company/dashboard/summary` aggregates with authenticated Company scope filtering, permission-omitted sections, responsive KPI/chart/operational dashboard views, range selection and retained lower-priority report jobs. Task 06 adds protected GSS role management, a redacted read-only system readiness model and authenticated Company contact settings with server-derived scope. Task 07 adds permission-controlled gateway/node edit actions, server-derived pristine-delete capability, transactional historical-device deletion blockers, structured lifecycle conflict responses, audit logging and compact accessible action controls with mutation feedback. Task 08 adds shared canonical bulk node parsing, one-transaction auditable batch creation, duplicate/validation conflict responses and Mantine preview/count/permission UX; it does not assign nodes or modify MQTT provisioning. Task 09 adds explicit APPEND/REPLACE provisioning mode, durable final membership and replacement history, per-gateway/node-type nonterminal concurrency protection and current/selected/final membership UX; it preserves the existing cmd 2 requestId/ACK flow and assignment audit history. Existing RBAC/scope, assignment history, notification unread, monitoring socket, logout, MQTT requestId/ACK, alarm and report behavior remains protected. The web unit harness now runs files serially within the established threads pool because shared jsdom globals caused parallel false failures. Task 09 adds only additive migrations and no seed change. Manual responsive browser acceptance remains for the later final acceptance wave. Production S3, standalone worker deployment, deployment/rollback infrastructure, long-term sensor retention/partitioning/archival/purge, legacy migration, and production CI/CD remain deferred.

## Wave 1 UI redesign handoff — 2026-07-23

Wave 1 is implemented for review. The shared GSS visual foundation now includes
the cyan semantic palette, navy responsive shell, entity-first primitives,
semantic status badges, compact data-table behavior, contextual action menus,
destructive confirmation modals and consistent modal footers. The living design
gallery is available at `/admin/design-system`.

The reviewed page families are Companies, Admin Company Detail, Company Areas,
Company Buildings and Company Users. Their existing APIs, routes, DTOs,
permission checks, company/resource scope filtering, i18n, realtime behavior
and legacy node-monitoring behavior remain unchanged. No Prisma schema,
migration, seed or backend business-rule change was made.

Focused unit tests and the exact-viewport authenticated visual capture pass.
Baseline captures were generated from the detached reference worktree at
`C:\Users\stran\Desktop\gss_iot_v3_codex_baseline\test-results`; Wave 1 captures
are under `test-results\ui-redesign.visual-capture-6fb69--at-the-requested-viewports`.
Wave 2 surfaces are recorded below.

## Wave 2 UI redesign handoff — 2026-07-23

Wave 2 is implemented for review for Devices, Assignments, Gateway Commands,
Organization Details and Company Roles. The pages reuse the Wave 1 entity-first
hierarchy, semantic status badges, compact tables, permission-aware overflow
menus, destructive confirmation modals and shared modal footers.

The existing API paths, DTOs, query keys, mutations, route guards, permission
keys, Company scope filtering, MQTT command endpoints/payload behavior,
assignment history rules, self-lockout behavior and inactive-session handling
remain unchanged. No backend, Prisma schema, migration, seed or business-rule
change was introduced. Existing Deactivate/Retire mutations were not invented:
the available lifecycle values are rendered semantically, while existing
Unassign/Delete flows remain available only through their existing endpoints and
blockers.

Focused web tests pass for devices, gateway commands, company resource details,
roles and permission-aware destructive actions. Authenticated Wave 2 visual
captures pass at 1440x900, 1280x800 and 390x844 for the seven review routes and
are stored under
`test-results/ui-redesign.visual-capture-51391--at-the-requested-viewports`.
Wave 3 was subsequently implemented; the final Wave 4 handoff below is the
current UI redesign status.

## Final UI redesign Wave 4 handoff — 2026-07-23

Final Admin/Company visual QA is implemented in the presentation layer only.
It corrects dashboard/report status interpolation and mobile badge layout,
adds monitoring mobile node-state cards while retaining desktop tables,
removes duplicate mobile realtime indicators, and normalizes the remaining
Admin company device lifecycle labels. Routes, API contracts, RBAC, Company
scope, MQTT/realtime, alarm/report/settings behavior and i18n contracts remain
unchanged. Exact viewport captures and the route/state matrix are recorded in
`docs/ui-redesign/WAVE4_FINAL_VERIFICATION.md`.

Workspace unit tests, lint, typecheck, build and API E2E pass. The aggregate
web E2E command timed out in an existing dark shared-surface evidence helper;
overall redesign release readiness remains conditional on that harness risk.

## Wave 3 UI redesign handoff — 2026-07-23

Wave 3 is implemented for the requested Dashboard, Monitoring, Alarms, Reports
and Settings surfaces. The pass reuses the Wave 1–2 GSS visual contract with
semantic status badges, compact entity/table hierarchy, overflow actions,
shared realtime status presentation, partial dashboard loading and an explicit
mobile report-job fallback. Existing routes, API paths, permission keys,
Company scope behavior, Socket.IO monitoring joins/events, alarm occurrence and
count-interval evidence, report lifecycle/export authorization and protected
settings behavior remain unchanged.

The original Wave 3 handoff deferred authenticated screenshots because the
available browser session was unauthenticated. Wave 4 superseded that gap
with the test-only protected and exact-viewport captures documented in
`docs/ui-redesign/WAVE4_FINAL_VERIFICATION.md`. The earlier focused-run hang
is no longer present: the full workspace unit suite passes. The aggregate web
E2E runner still has the separate documented dark-surface evidence timeout.

## Targeted post-Wave-4 correction handoff — 2026-07-25

The feedback-driven dashboard and monitoring correction plus the read-only
Permission Catalog vertical slice are implemented without starting Wave 5 or
Phase 14. Dashboard and realtime summary metrics now share compact neutral
surfaces and remain six-across at 1280/1440. Telemetry and bounded node-history
charts expose portal-based mouse/keyboard tooltips. Company monitoring building
entries use compact semantic whole-card navigation without nested badges.

Admin `/admin/settings/permissions` is guarded by `permissions.view` and returns
only GSS/BOTH permissions from `GET /admin/permissions`. Company
`/company/permissions` remains guarded by `company-permissions.view` and returns
only COMPANY/BOTH permissions from `GET /company/permissions`. Both routes share
a searchable read-only page and permission-filtered navigation. The seed now
idempotently creates and updates concise permission descriptions; the existing
nullable column is reused, so no migration was added.

Focused web and API permission/denial tests pass. The exact 1440x900, 1280x800,
1024x768 and 390x844 responsive visual flow also passes, including one-row and
tooltip viewport assertions. Its artifacts are under
`test-results/ui-redesign.visual-capture-95a40--exact-responsive-viewports`.
Full gate results and the pre-existing aggregate web E2E dark-helper risk are
recorded in `docs/ui-redesign/POST_WAVE4_TARGETED_VERIFICATION.md`.

## Targeted platform/Company branding and private logo slice — 2026-07-25

The post-Wave-4 shell now uses one shared `Global Smart Solutions` Activity brand in Admin and
Company headers. The Company sidebar is tenant-owned and loads the authenticated company logo with
an initials/skeleton fallback. Company Settings and the existing Admin Company Edit dialog share a
permission-aware preview/upload/replace/remove editor; Company mutations refresh the sidebar
without a reload.

The API adds a provider-neutral private company-logo boundary with memory test, local development
and mandatory private S3 production providers. PNG/JPEG/WebP magic-byte validation, 2 MiB limits,
server-derived ownership, opaque keys, transactional metadata/audit updates, rollback cleanup and
best-effort superseded-object deletion are implemented. `Company.logoKey` was already present, so
no Prisma migration is introduced. Public company responses expose `hasLogo`, never the key.

This is a targeted correction only. Phase 14 and a new UI wave remain not started. Production S3
credentials, bucket provisioning and deployment are not claimed. Verification evidence is recorded
with the task handoff after the full gates; the existing aggregate web E2E dark-helper timeout
remains a separately tracked harness risk.

Verification completed for this slice:

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass;
- all 65 API E2E tests pass, including logo permission, isolation, validation, ETag and removal
  coverage;
- focused Company/Admin branding Playwright passes 2/2 across light/dark desktop, tablet and mobile;
- screenshots are under the two `test-results/ui-redesign.visual-capture-*light-and-dark-viewports`
  task folders and were manually inspected after transition settling;
- the repository-wide Prettier check still reports 99 pre-existing/out-of-scope files; every file
  changed for this logo slice is formatted;
- the aggregate web Playwright command still exceeds the six-minute bounded run in the previously
  documented dark shared-surface harness, while the focused branding run remains green.

## Lifecycle/deletion/unassignment/tabs/pagination correction — 2026-07-27

The repository now uses the supplied case-sensitive SVG assets in both portal headers and the Admin
sidebar, an always-light Company logo plate, SVG-safe shared row/card action guards, full-width
route-driven Company Detail tabs and the shared `WorkspaceTabs` contract. Reversible lifecycle
mutations are explicit and separate from pristine permanent deletion. Alarm Event/Notification
deletion archives evidence. Gateway/Node company unassignment preserves and audits assignment
history with hierarchy blockers/cascade rules.

An additive Prisma migration introduces archive actor columns and pagination/deleted-state indexes.
The shared 50/100 collection envelope is wired through organization, company-management, device,
role/permission, gateway-command, alarm, notification, sensor-history and report surfaces. Phase 14
remains not started. Architecture and rollback details are in
`docs/architecture/LIFECYCLE_DELETION_PAGINATION.md`.

Verification for this correction is complete:

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`
  pass; the production build retains the known bundle-size advisory;
- the workspace unit gate passes 43 test files and 135 tests in total: config 6, contracts 5,
  shared UI 14, API 33 and web 77;
- the new migration applied successfully to the E2E schema; the initially affected RBAC, devices,
  gateway-command and monitoring E2E files pass 49/49 after pagination-contract updates, while the
  other three API E2E files passed 16/16 in the full run;
- aggregate `pnpm --filter web test:e2e` passes 14/14 in 11.7 minutes, including protected
  Admin/Company routes, supplied SVG branding, Company logo editors, exact Wave-4 viewports,
  light/dark states and overflow-menu command drawer evidence;
- representative 1440, 768 and 375 screenshots were inspected from
  `test-results/ui-redesign.visual-capture-30d0a-cross-navigation-and-tables`;
- every format-supported file changed by this correction passes Prettier. The repository-wide
  `pnpm format:check` remains red on 102 pre-existing/out-of-scope files, none from this correction.

## Post-lifecycle regression, building images and history ranges — 2026-07-27

The previously pending lifecycle migration is applied to the local development and E2E schemas;
`prisma migrate status` reports all 18 migrations applied. Alarm/Notification lists and unread
counts are verified in both authorization contexts, and the dashboard now requests report page size
50 before displaying five items. Prisma database exceptions log method, path, code and metadata on
the server while returning a generic frontend error.

Building PLAN/REAL metadata entry is replaced by real private multipart upload in both portals. The
shared memory/local/S3 private-asset boundary, strict raster validation, four-per-kind limit,
authenticated streams, durable provider deletion/retry state, audit trail and building RESTRICT
foreign key are implemented. Company Building Plan and Admin Company Buildings reuse one responsive
image manager without exposing storage keys.

Node detail history now supports Hour 1/12/24 and a local calendar Day, UTC half-open API ranges,
50/100 table pagination and an ascending chart capped at 500 deterministic sampled points with
explicit metadata. The Create Alarm Rule form uses the responsive large two-column form contract,
and one light/dark custom scrollbar contract now covers root and Mantine overflow surfaces.

Architecture, rollout and rollback details are in
`docs/architecture/BUILDING_IMAGES_AND_NODE_HISTORY.md`. Phase 14 and production S3 provisioning
remain deferred.

Verification for this correction:

- Prisma Client generation passes; both development and E2E schemas report all 18 migrations
  applied with no pending migration;
- `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass. The aggregate unit gate passes
  35 files and 142 tests: config 6, contracts 5, shared UI 14, API 38 and Web 79;
- the complete API E2E gate passes 8 files and 68 tests, including lifecycle schema-lag,
  Admin/Company Alarm/Notification, building-image storage/authorization and monitoring-range
  coverage;
- Web browser verification passes the four bootstrap cases and all 12 visual cases when run in
  bounded groups. The aggregate wrapper was also attempted but exceeded its tool window because
  the evidence sweep generates more than 100 full-page captures; no individual case remains
  failing;
- representative building-image, Node history tooltip, Alarm Rule modal and Role editor desktop/
  mobile captures were inspected under `test-results/ui-redesign.visual-capture-d805f--management-in-both-portals`,
  `test-results/ui-redesign.visual-capture-95a40--exact-responsive-viewports` and
  `test-results/ui-redesign.visual-capture-1dbc8-le-and-role-editor-surfaces`;
- every file changed for this correction passes Prettier. The repository-wide
  `pnpm format:check` remains red on 98 pre-existing/out-of-scope files and is not expanded into a
  broad formatting rewrite.

## Targeted operations, media and Administrator correction — 2026-07-28

Recipient Policies now use a focusable whole-row Drawer contract with no Policy Actions column or
row menu. The pre-fix Admin Alarm browser run captured
`TypeError: Cannot read properties of null (reading 'checked')`; synchronous checkbox snapshots,
current-page reconciliation and stable confirmation IDs correct the crash without weakening the
resolved-only archive invariant.

Admin and Company realtime node workspaces now include permission-gated ordered private PLAN/REAL
viewers with complete fitted initial display, controls, pointer wheel/pan and bounded recovery. The
Company Dashboard adds the backend-scoped active Company-user KPI, the sidebar logo fills its
contained plate, and Admin Companies use distinct private-logo identity cards while retaining table
view.

The new Administrators navigation group exposes the canonical existing routes. `/admin/gss-users`
reuses `admin-users.view/create/update/delete`, 50/100 pagination, bcrypt/audit infrastructure and a
transaction-serialized last-active-Super-Admin recheck for deactivate/demote/delete. It never mixes
Company RBAC or exposes password/session internals. No schema migration or seed was required.

Final verification passed lint, typecheck and build; the unit suites passed 37 files / 153 tests and
the API E2E suite passed 8 files / 75 tests. All 21 browser cases are green across the full run and
corrected-case reruns (19 unaffected cases passed in the full run and both corrected legacy cases
passed on rerun), with the four targeted correction journeys also passing together. Reviewed light,
dark, desktop and mobile evidence is preserved under
`docs/quality/screenshots/2026-07-28-targeted-correction/`. Production deployment and commits remain
intentionally unperformed.

## 2026-07-29 two-tier archive/retention foundation

Forward migration `20260729100000_two_tier_archive_purge_retention` is applied in the local
development database. It adds canonical archive metadata where missing, GatewayCommand/AuditLog
scope provenance, GSS-only permissions, durable `DeletionJob` and sanitized `PurgeReceipt`.

Implemented code now makes Company-owned Delete an Archive action; removes Company permanent-delete
controllers; excludes archived ancestors from authentication, scope, monitoring, alarms, reports,
devices, dashboard, command and upload flows; adds `/admin/archive`; adds organization/alarm/terminal
command purge adapters with bounded SensorReading deletion and external-storage cleanup; and adds
180-day reference-safe retention plus Admin/Company Sensor History routes.

Verification completed for the foundation on 2026-07-29:

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`
  pass. The unit gate passes 39 files and 158 tests; the production build retains the known
  JavaScript chunk-size advisory.
- Prisma generate/validate/deploy/status pass. Both the development database and isolated E2E
  schema report all 21 forward migrations applied with no pending migration.
- API E2E passes 8 files and 75 tests after updating the former permanent-delete and scoped-object
  expectations to the Archive/404 isolation contract.
- Web Playwright passes all 21 configured browser tests across the 8.5-minute responsive/theme
  visual matrix.
- All 14 newly created source/document files pass Prettier and `git diff --check` passes. The
  repository-wide `pnpm format:check` remains red on a pre-existing 228-file formatting baseline;
  unrelated files were intentionally not rewritten.
- The foundation entry above is superseded by the completion entry below; its then-open repository
  verification items are now closed.

### 2026-07-29 continuation correction

The canonical Archive contract is now used by every Admin/Company organization-management
frontend Delete mutation; application and E2E source no longer sends `/permanent`. Company
confirmation copy remains evidence-safe, and the Company dashboard restores a maximum six-column
desktop grid so a seventh KPI wraps predictably.

Forward migration `20260729140000_deletion_worker_lease_and_user_evidence` adds database lease,
heartbeat and attempt metadata to `DeletionJob`, plus nullable evidence-safe notification recipient
provenance. The worker conditionally claims pending or stale-running jobs and renews its lease.
CompanyUser, CompanyPosition and custom CompanyRole purge adapters now exist and preserve immutable
notification/policy snapshots while rejecting active/protected dependencies.

The migration is applied to the local development schema. Prisma generate/validate, lint,
typecheck, config unit (8), API unit and Web unit pass. The remaining repository items from this
continuation are closed by the completion entry below.

### 2026-07-29 Archive/Purge/Retention completion

Forward migration `20260729170000_archive_export_and_filtered_purge` adds the Archive evidence
ReportType. Archive capability contracts now use `ARCHIVE | PERMANENT_PURGE | NOT_ALLOWED`; child,
historical assignment, image, reading, alarm, notification and report evidence no longer blocks
Archive. Active teardown is transactional and parent-derived Site/Building evidence is visible.

Archive Center now provides backend filters, subtree detail, CSV/XLSX jobs and authorized download,
preview fingerprints, typed confirmation, progress/failure/retry and permission-conjoined purge.
Sensor History now has server-scoped cascading Company/Site/Building/NodeType/Node options, 31-day
filters, chart/table, report export and GSS-only typed filtered purge. Deletion workers have
conditional leases, heartbeat ownership checks, stale recovery, persisted counts, crash-after-root
resume and upserted exactly-one receipt. The reconciliation report covers command/assignment
provenance, FK orphans and storage metadata without exposing keys.

The final aggregate verification is green for install, Prisma generate/validate/status, lint,
typecheck, 42 unit files / 171 tests, production build, 9 API E2E files / 86 tests and 23 aggregate
Playwright tests in 6.6 minutes. The isolated performance schema processed 100,001 readings in
1,000-row batches, deleted 100,000 while preserving the referenced row, completed purge in
14.085 seconds at about 7,100 rows/second, and observed a 5 ms maximum concurrent query latency with
no database lock wait. `git diff --check` and the task-changed-file Prettier gate pass. The
repository-wide `pnpm format:check` still reports 164 unrelated pre-existing baseline files; they
were not broadly rewritten under the repository change-discipline rule.

The local development `localhost:5432/gss_iot_v3?schema=public` target reports all 23 migrations
applied. The idempotent initial seed was executed twice with stable counts: 92 permissions, five GSS
roles, one active Super Admin, three NodeTypes and five global Company role templates. All verified
tenant and operational tables remain empty. Only production S3 version/delete-marker
credentials/policy, backup/legal-hold/restore authorization and purge SLA remain external open
decisions.

## 2026-08-01 production correctness and session hardening

Company edit inputs now snapshot React event values before functional updates and retain exact
PATCH/cancel behavior. The authenticated shell renders one theme-aware shared platform brand.
Sensor History and Archive share Mantine local date/optional-time controls with tested UTC, DST,
exclusive History and inclusive date-only Archive boundaries.

Company Area and Building detail pages now consume bounded backend overview read models with
independent database totals, permission-aware optional sections, deduplicated user access evidence
and backend scope guards. Browser REST and Socket.IO authentication now uses HttpOnly access
cookies, absolute-lifetime rotating refresh families, double-submit CSRF, credentialed allowlisted
CORS and one-shot refresh/retry/reconnect behavior. Forward migration
`20260801090000_http_only_rotating_auth` is applied to development and E2E schemas; all 24
migrations report applied with no pending migration.

Final verification for this correction:

- `pnpm install --frozen-lockfile`, Prisma generate/validate/deploy/status, `pnpm lint`,
  `pnpm typecheck`, `pnpm test` and `pnpm build` pass. Unit/component coverage passes 49 files and
  197 tests; the production build retains only the known JavaScript chunk-size advisory.
- `pnpm --filter api test:e2e` passes 10 files and 92 PostgreSQL-backed tests, including rotating
  refresh reuse/parallelism, CSRF/context isolation, scoped overview totals and Socket.IO cookie
  lifecycle denial.
- Full Playwright verification passes all 24 browser tests in 15.0 minutes across responsive
  light/dark shells, calendar local-time behavior, company and monitoring views, Archive/History
  operations and no-permission states.
- `pnpm i18n:audit` passes 1,040 KO/EN keys. Task-changed files pass Prettier and `git diff --check`;
  repository-wide `pnpm format:check` still reports the unrelated 123-file historical formatting
  baseline, which was not expanded into a broad rewrite or the user's pre-existing changes.

No production deployment, commit, push, pull request or Phase 14 work was performed.

## 2026-08-03 shared-header cleanup and Node heartbeat offline state

The shared Admin/Company header now renders one translated current-route context after the existing
theme-aware platform brand and divider; the duplicate compact `portal / route` caption is removed.
No route, control, permission, logo or responsive shell behavior changed.

Accepted unique sensor readings now serve as Node heartbeats. A bounded evaluator applies the fixed
five-minute stale boundary to operationally eligible `LatestNodeState` rows with a conditional
database transition, preserves telemetry/evidence/`lastSeenAt`, and emits one scoped realtime event
only for the winning update. The next accepted reading recovers immediately. Admin summaries and
Company/Admin monitoring reconnect paths now resynchronize from persisted state, stale events are
ignored, and inventory/card connectivity presentation follows the same boundary/status truth.

No Prisma migration or seed change is required because `LatestNodeState.lastSeenAt` is already
indexed. Focused config, API evaluator, Web component and PostgreSQL/Socket.IO monitoring E2E tests
pass, including 4:59.999 versus 5:00.000, scope isolation, summary propagation and recovery.

## 2026-08-03 frontend state-management architecture

The Web application now uses TanStack Query v5 as the server-state boundary across Companies,
devices, users/roles/permissions/settings, organizations, alarms/notifications, reports, Archive,
Dashboard, Sensor History and Admin/Company monitoring. Query keys include auth context, user ID and
Company ID where applicable; filters and pagination are stable key members. JSON mutations use
TanStack mutations with resource-scoped invalidation or direct cache replacement. Authorized Blob
downloads/Object URLs and multipart image/logo uploads remain intentionally imperative and are
never persisted.

The single root QueryClient has explicit 30-second stale and 10-minute garbage-collection windows,
focus/reconnect reconciliation, bounded retry and no mutation retry. Query functions forward the
TanStack AbortSignal. Auth restore, logout, expiry, inactive-session, user change, context change and
Company identity change clear the cache before another identity can render. The existing cookie and
single-flight refresh implementation remains authoritative.

Zustand stores only the Admin and Company Monitoring `CARD | TABLE` preferences, with a versioned,
allowlisted persistence shape and migration from both legacy localStorage keys. Auth, permissions,
entities, telemetry, errors, jobs and sockets are excluded. Router search params own collection
pagination/search and the migrated device, monitoring, Sensor History and Archive filters; local
React state continues to own forms, modals, confirmation and transient selection.

No backend route, DTO, RBAC/scope rule, MQTT/realtime event contract, database schema, migration or
seed changed. Focused tests prove cache identity isolation, two-Company separation, HTTP retry
limits, auth expiry/user-switch clearing, URL normalization/history, preference migration and
sensitive-state exclusion. Frozen install, task-file Prettier, lint, typecheck, `git diff --check`,
53 unit/component files with 226 tests, production build, 10 API E2E files with 93 PostgreSQL-backed
tests and all 24 Playwright browser tests pass. The build retains only the known large-chunk
advisory; all 24 existing migrations are applied in the E2E schema with none pending. Phase 14
remains not started.

Final verification for this correction:

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm i18n:audit`, `pnpm test`
  and `pnpm build` pass. Unit/component coverage passes 50 files and 213 tests; the production build
  retains only the known JavaScript chunk-size advisory.
- `pnpm --filter api test:e2e -- --retry=1` passes all 10 files and 93 PostgreSQL-backed tests. The
  task-focused monitoring spec passes 10 tests without retry and includes exact timeout, inactive,
  unassigned, archived, cross-company realtime and recovery coverage.
- `pnpm --filter web test:e2e -- --workers=1 --retries=1` passes all 24 browser tests in 16.3
  minutes. The focused Admin/Company KO/EN header test also passes independently at 1440×900,
  1280×800 and 390×844.
- Task-changed files pass Prettier and `git diff --check`. No production deployment, commit, push,
  pull request, offline notification, firmware or Phase 14 work was performed.

## 2026-08-04 Phase 14 App EC2 + DB EC2 deployment baseline

Phase 14 has started with a bounded deployment-readiness slice. Production now has separate API and
Web Dockerfiles, an App-EC2-only Compose manifest, loopback container bindings, host Nginx and
Certbot topology, immutable Docker Hub image publishing, protected staging/production deployment,
migration-before-start, verified pre-deploy PostgreSQL backup, public health/CSRF/Web smoke checks,
application image rollback and isolated restore-rehearsal tooling.

The deployment topology is App EC2 plus a private DB EC2 and the already-operated external physical
MQTT broker. No PostgreSQL, Redis or MQTT container is included on App EC2. The API remains the MQTT
client and preserves the exact Phase 8 `requestId`, numeric wire payload, durable outbox and strict
ACK behavior. Its broker endpoint remains `mqtt://gssiot.iptime.org:10200`; the existing username,
password and topic contract are unchanged. GitHub Environment application values use the exact
validated `.env` keys; SSH/Docker Hub deployment credentials remain separate. Production rendering enforces S3, secure cookies,
`MQTT_ENABLED=true`, `MQTT_FAKE_ACK=false`, `DELETION_WORKER_ENABLED=false`,
`SENSOR_RETENTION_ENABLED=false` and `SENSOR_RETENTION_DRY_RUN=true`.

Local infrastructure now starts only PostgreSQL because Redis has no runtime consumer and local
Mosquitto contradicts the approved external-broker topology. Stale template env files and generated
browser/log artifacts are excluded from source and Docker contexts; the mandatory legacy node-type
assets and `reference/source-materials` remain preserved. No Prisma migration, seed execution,
production deployment, credential provisioning or live broker/S3/database acceptance is claimed by
this repository slice.

Repository verification passes frozen install, Prisma generate/validate, lint, typecheck, the
1,040-key i18n audit, 53 unit/component/deployment files with 228 tests, production build, 10 API
E2E files with 93 PostgreSQL-backed tests and the four-test Playwright bootstrap smoke. All 24 E2E
migrations are applied with none pending. Production Compose config, Bash syntax, the 57-key raw env
renderer/schema integration and a clean PNPM deploy/Prisma runtime packaging probe pass. Docker
Desktop was not running locally, so the actual Linux image build is delegated to the new mandatory
CI container-build gate and is not falsely claimed as local evidence.

The production preparation clarification preserves all 24 committed migration directories and
documents `prisma migrate deploy` as the only EC2 schema command. EC2 does not generate migrations.
The asset and report S3 buckets remain private: company logos and scope-protected building plans
currently share the authenticated asset boundary, so making the bucket public would bypass the
accepted Company/building authorization model. Docker image delivery targets private
`gssiot2026/gss-iot-v3-api` and public `gssiot2026/gss-iot-v3-web` repositories with separate
push/read tokens. The public Web image contains only Nginx and the static browser bundle; API runtime
code and secrets remain private. The step-by-step infrastructure guide records the AWS, S3, Docker
Hub, DNS/Certbot and GitHub Environment setup; the original repository slice did not itself create
cloud resources or credentials.

Operational provisioning has now started in `ap-northeast-2`. App EC2
`i-01b813d151385f76d` is running as `t3.medium` with Elastic IP `13.209.142.179`; SSH, Nginx,
Docker Engine 29.7.1, Docker Compose 5.4.0 and a test container have been verified. Hostinger DNS
is configured for the apex Web name and `apiv3.infogssiot.com`, while the legacy
`api.infogssiot.com` record remains unchanged. Both Hostinger authoritative nameservers now resolve
the V3 names to the Elastic IP. The final Nginx vhosts are active, Certbot issued one ECDSA
certificate for `infogssiot.com` plus `apiv3.infogssiot.com`, and the renewal dry-run succeeded.
External checks confirm HTTP `301` redirects, trusted TLS and the expected HTTPS `502` while the
API/Web containers are not yet deployed. V3 auth cookies are host-only to the
`apiv3.infogssiot.com` API; the renderer rejects a shared `AUTH_COOKIE_DOMAIN` so credentials are
not sent to the preserved legacy API hostname. DB EC2 PostgreSQL provisioning, private App-to-DB
acceptance and public-IPv4 removal are complete. The private versioned asset/report S3 buckets are
created with Block Public Access enabled; IAM credentials, GitHub Environment configuration, image
publication and application deployment are not yet complete.

Focused hostname/cookie verification passes the two-case production env renderer test, the four-case
Web cookie/CSRF test, all nine config environment tests, repository lint, monorepo typecheck,
task-file Prettier and `git diff --check`.

TLS operational evidence records certificate expiry at `2026-11-02 06:40:49 UTC`, successful
Certbot renewal simulation, public resolution to `13.209.142.179`, and preservation of the legacy
`api.infogssiot.com` address at `13.209.7.74`.

DB networking uses the accepted cost-aware baseline: launch in the existing `ap-northeast-2c`
default/public-route subnet with automatic public IPv4 disabled and only `gss-db-sg`. A temporary
public IPv4 is allowed solely for outbound package installation and reviewed maintenance, after
which it is disabled. Operator SSH remains through App EC2 to the DB private IP; DB `22` and `5432`
are never opened to an Internet CIDR.

DB EC2 `i-08b36ea98ccd64956` is running as `t3.medium` in subnet
`subnet-0851ebafe2486f95d`, Availability Zone `ap-northeast-2c`, with private IP
`172.31.37.205`, required IMDSv2 and the approved key pair. PostgreSQL 16.14 is active after package
upgrade/reboot and reports `Etc/UTC`. PostgreSQL now accepts only the approved TLS/SCRAM application
path for database `gss_iot_v3` and role `gss_app`; direct DB-host and App-EC2 tests both returned
`gss_app|gss_iot_v3|Etc/UTC|true` over `sslmode=require`, with the App using private DB address
`172.31.37.205:5432`. The default subnet-assigned temporary public IPv4 `3.39.11.24` was removed
after the private connectivity check.

Private production buckets `gss-iot-v3-prod-assets-796973490873` and
`gss-iot-v3-prod-reports-796973490873` are now provisioned in `ap-northeast-2` with ACLs disabled,
all S3 Block Public Access controls enabled, versioning enabled and default SSE-S3 encryption.
The production env example now names those deployed buckets. Separate least-privilege asset/report
runtime identities and access keys plus separate Docker Hub CI push/App read tokens have been
created and transferred into the protected GitHub Environment. Both production S3 identities now
pass real scoped PUT/GET/DELETE object round trips from the API container.
The Windows operator flow now includes a redaction-safe GitHub Environment configurator that
requires repository `ADMIN`, verifies the recorded App EC2 ED25519 fingerprint, reads ignored local
credentials, prompts securely for the production database password and leaves the local development
`DATABASE_URL` unchanged.

The operator successfully applied the configurator to the GitHub `production` Environment. It
created or updated all 14 deployment secrets and the exact workflow variables without logging
secret values. Immutable image publication and App EC2 deployment are operational.

The operator-required production bootstrap credential exposed a previous 12-character validation
conflict during the final release gate. `GSS_SUPER_ADMIN_PASSWORD` now has an explicitly accepted
eight-character minimum with boundary coverage; JWT secrets retain their separate 32-character
minimums. No credential value is recorded in source or planning documentation.

The same release gate exposed nondeterministic repeated `prisma migrate deploy` calls from isolated
Vitest E2E setup workers. E2E migration now runs once in Vitest global setup before the serial suite
files; per-file setup retains only the guarded schema reset. This changes test orchestration only,
not production migration order or application behavior.

Final pre-commit release evidence passes frozen install, lint, typecheck, production build, all 53
unit/component files with 228 tests, both deployment renderer tests and all 93 PostgreSQL-backed API
E2E assertions. The first post-harness E2E run passed 92/93 and hit one local-load Prisma
interactive-transaction timeout; the complete RBAC file then passed 17/17 in isolation. Added-line
secret scanning confirms no ignored AWS, Docker, JWT, MQTT password or bootstrap credential was
introduced into the release diff.

Verification for this clarification passes frozen install, lint, typecheck, the 1,040-key i18n
audit, targeted deployment-file Prettier, raw production env renderer tests, production Compose
config, 53 unit/component/deployment files with 228 tests, production build and 10 API E2E files
with 93 PostgreSQL-backed tests. Prisma reports all 24 committed migrations applied with none
pending in both the E2E and local development schemas. `git diff --check` passes with Windows
line-ending warnings only. Repository-wide `pnpm format:check` still reports 117 pre-existing,
task-unrelated files; they were not bulk-reformatted as part of this deployment slice. Phase 14
remains in progress until real cloud/provider acceptance is recorded.

## 2026-08-04 live production release acceptance

GitHub `production` now contains the deployment variables and 14 secrets. Initial release
`sha-8643ba6116ad` and current release `sha-423a65644900` were published successfully after the
workflow verified both the CommonJS contracts runtime import and the packaged
`debian-openssl-3.0.x` Prisma engine. Current publish run `30909287672` and deployment run
`30909679012` completed successfully after a verified PostgreSQL backup, idempotent
`prisma migrate deploy`, API/Web replacement and public HTTPS health, CSRF and Web-shell checks.

App EC2 reports both `gss-iot-v3-api-1` and `gss-iot-v3-web-1` healthy on the immutable release.
Prisma reports all 24 committed migrations and an up-to-date production schema. Public
`https://apiv3.infogssiot.com/health`, `/auth/csrf` with the Web Origin and
`https://infogssiot.com/` return HTTP 200. Nest completed startup, connected to the unchanged
external MQTT broker and subscribed to the configured `GATE_RES`, `GATE_PUB`, `GATE_ANG` and
`GATE_FORM` filters. This is broker connectivity evidence, not yet a real sensor-message or
hardware command/ACK acceptance claim.

The clean Linux releases exposed and corrected five packaging/deployment defects: Web
workspace dependencies now build before the Web package; remote script modes are applied as root;
the migration container invokes its packaged Prisma binary directly; and the API image builds
contracts as CommonJS with OpenSSL 3 available during Prisma generation; and the production API
package now includes the single source dependency required by the explicit TypeScript seed. These
corrections add no schema, migration or seed-content change. Initial production migration applied
the preserved 24 migrations once; subsequent deployments reported no pending migrations.

The explicit idempotent production seed completed on current release `sha-423a65644900`. Database
verification confirms the configured bootstrap account is active, belongs to the protected
`gss_super_admin` role and matches the protected environment password. A public-origin login smoke
passed with CSRF HTTP 200, login HTTP 201, the exact Web CORS origin and session cookies issued.

Production S3 provider acceptance now passes. After the scoped identity policies were attached,
the live API container completed and cleaned up real PUT/GET/DELETE smoke objects in both the asset
and report buckets. Because the buckets are versioned, normal retained versions/delete markers
remain governed by the still-open cleanup/retention decision. The originally supplied Docker Hub
read-only PAT could not pull the private API repository; `DOCKERHUB_READ_TOKEN` temporarily contains
the working push-capable PAT so production can run. Replace it with a newly verified read-only PAT.

## 2026-11-24 security-office gateway alarm linkage

Registering a gateway as `SECURITY_OFFICE_GATEWAY` previously had no runtime effect: cmd 3 was only
available as a manual Admin API call. The new `SecurityOfficeAlarmModule` recomputes the Area-wide
desired state from persisted `LatestNodeState` after every accepted reading (coalesced per Area) and
in a 30-second reconciliation sweep, then applies it per office gateway in one gateway-locked
transaction that supersedes any still-active cmd 3. Behavior, payload mapping and limits are
recorded in DEC-2026-11-24-01.

Local verification on 2026-11-24 (Node 22.23.5 after replacing the local Node 20.12.2, whose engine
range skipped the rolldown Windows binding): `pnpm install --frozen-lockfile`, Prisma generate,
`pnpm lint`, `pnpm typecheck`, `pnpm test` (contracts 5, config 11, UI 14, API 82 including the new
security-office decision suite, Web 127, deployment renderer 2), `pnpm build` (known chunk-size
advisory only), task-file Prettier and `git diff --check` pass. The new PostgreSQL-backed
`apps/api/test/e2e/security-office-alarm.e2e-spec.ts` was not run locally because no local
database was started; it is delegated to the CI `api-e2e` job and must pass before this slice is
considered verified. Live office-gateway hardware acceptance is pending.
