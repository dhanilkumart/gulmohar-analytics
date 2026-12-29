# Gulmohar Insights --- Production Deployment Handover

**Document date:** 29 December 2026\
**Latest production release:** `c986cff` (from `76aeb22`)\
**Branch:** `main`\
**Production host:** `srv2135500` (`189.72.146.40`)\
**Deployment status:** 29 December application release deployed; local and public HTTP endpoints returned the expected unauthenticated `/login` redirect. Production backfill ran for the requested dates; older sales recovery items remain outstanding. Current migration status and browser login remain unverified.

## 1. Purpose and operating rules

This is the deployment handover and reusable checklist for the next
deployment session.

-   Work **one bounded step at a time**. Run one command, inspect its
    output, then choose the next step.
-   Inspect branch, commit, and Git status before repository changes.
-   Preserve production data, existing backups, and VPS-specific
    configuration.
-   Never use `git reset --hard`, `git clean`, force-push, database
    reset, `DROP`, `TRUNCATE`, or broad overwrite commands.
-   Do not overwrite the production Compose files or worker
    configuration.
-   Do not disturb `edutoofan` or the shared PostgreSQL service.
-   Never print or paste `.env` contents, credentials, cookies, API
    keys, passwords, or tokens.
-   Review migration SQL and the exact runtime before applying
    migrations.
-   Stop and investigate unexpected Git, database, migration, container,
    or health-check results.

## 2. Production environment

  -----------------------------------------------------------------------------------
  Item                                Value
  ----------------------------------- -----------------------------------------------
  OS                                  Ubuntu 24.04.5 LTS

  Host timezone                       UTC

  App directory                       `/opt/apps/gulmohar-analytics`

  App container                       `gulmohar-analytics`

  Production Compose                  `compose.prod.yaml`

  App port mapping                    `127.0.0.1:8100:3000`

  Public URL                          `https://gulmohar.macific.com`

  PostgreSQL container                `shared-postgres`

  PostgreSQL version                  18.6

  Database                            `gulmohar_analytics`

  App DB role                         `gulmohar_app`

  Docker network                      `shared-db-net`

  Backup root                         `/opt/backups/gulmohar-analytics`

  Worker service/timer                `gulmohar-petpooja-sync.service` /
                                      `gulmohar-petpooja-sync.timer`

  Worker timezone                     `Asia/Kolkata`

  Worker env                          `/etc/gulmohar-analytics/petpooja-sync.env`

  Worker state                        `/opt/data/gulmohar-analytics/petpooja-sync/`
  -----------------------------------------------------------------------------------

The PostgreSQL instance is shared. Do not recreate, stop, or reconfigure
it. Do not disturb `edutoofan`.

Sensitive files: - App env: `/opt/apps/gulmohar-analytics/.env` - Worker
env: `/etc/gulmohar-analytics/petpooja-sync.env`

Do not display their contents.

## 3. Release and Git state

Release commit: - `e817f0d8258ff07e432716e6b1540810ca11620c` -
`feat(inventory): implement three-layer purchase and consumption retention`

Local `dev`, local `main`, `origin/dev`, and `origin/main` were aligned
to this release. The release was pushed. On the VPS, `git fetch` was run
and `git pull --ff-only origin main` successfully fast-forwarded the
checkout to this commit. VPS `HEAD` and `origin/main` matched.

### Intentional VPS-local changes --- preserve them

``` text
 M compose.prod.yaml
 M compose.sync.yaml
?? compose.sync.yaml.bak-before-egress
```

-   `compose.prod.yaml`: local port mapping `127.0.0.1:8100:3000`.
-   `compose.sync.yaml`: local `sync-egress` network configuration using
    external `gulmohar-analytics_default`.
-   `compose.sync.yaml.bak-before-egress`: preserved pre-egress worker
    Compose backup.

The incoming release did not change either Compose file. Never discard
these local changes.

Six unrelated untracked items on the local workstation were also
preserved and not committed: -
`docs/Gulmohar_Insights_Project_Handbook.md` -
`docs/PETPOOJA_SYNC_DATABASE_STRUCTURE.md` - `docs/json-data/` -
`gulmohar_analytics_backup_20261225.dump` -
`manual_stock_backup_20261225.csv` - `notes.md`

## 4. Local release audit

The combined local audit reported:

  --------------------------------------------------------------------------------
  Check                               Result
  ----------------------------------- --------------------------------------------
  Branch / commit                     `main` /
                                      `e817f0d8258ff07e432716e6b1540810ca11620c`

  Tracked working tree                Clean

  Prisma schema validation            Passed

  `npx tsc --noEmit`                  Passed

  Inventory + Purchase/Consumption    42/42 passed
  integration tests                   

  Superuser RBAC tests                5/5 passed

  `npm run build`                     Passed

  Static pages                        54/54 generated
  --------------------------------------------------------------------------------

These checks refer to the same release code before production
deployment.

### Superuser implementation audited

-   Adds `AppRole.SUPERUSER`, database enum value `superuser`.
-   Superuser can manage ADMIN and lower roles.
-   ADMIN cannot manage ADMIN or SUPERUSER.
-   Protects the last active Superuser.
-   Server-side guards cover `/dashboard/manpower`,
    `/dashboard/reports`, and `/api/dashboard/manpower` GET/POST.
-   Includes idempotent, non-destructive
    `scripts/bootstrap-superuser.ts`.

Do not run the bootstrap script automatically. Review its usage and
account-selection requirements separately.

## 5. Purchase/Consumption restructuring

The release introduces three retention layers:

1.  Sanitised source invoice JSON in JSONB `raw_payload`.
2.  Structured invoice header fields in existing parent tables.
3.  Dedicated Purchase/Consumption child-item tables retaining each
    source item in `raw_item`.

Audited implementation characteristics: - Existing invoice tables, IDs,
relations, and unique identities are retained. - Separate child tables
for Purchase and Consumption. - Parent upsert and child replacement are
atomic in a Prisma transaction. - Sync is designed to be idempotent. -
Petpooja pagination follows `refId` continuation (up to 50 records per
page). - Zero and null are preserved distinctly. - Manual/imported data
separation and analytics logic are preserved. - Sensitive source values,
including `SERVER_PRIVAT_ADDRESS`, are sanitised.

### Precision targets

  Field category                       Precision
  ------------------------------------ -----------------
  Invoice totals                       `Decimal(12,2)`
  `roundOffAmount`                     `Decimal(12,3)`
  Item price / weighted price          `Decimal(14,6)`
  Quantity / yield quantity            `Decimal(14,4)`
  Item amount, discount, tax amounts   `Decimal(12,3)`

Precision correction restores values from `raw_item`; preserve
null-versus-zero semantics.

### Local backfill results --- not production results

Local backfill covered 2026-11-01 through 2026-12-24 inclusive:

  Metric                    Result
  ----------------------- --------
  Purchase invoices            762
  Consumption invoices       1,319
  Successful batches            16
  Purchase item rows         4,834
  Consumption item rows     12,103

Local checks reported all raw payloads non-null, redaction clean,
parent/child counts matching, zero duplicate invoice identities, zero
duplicate parent+line-index combinations, zero orphan items,
manual-entry tables unchanged/empty, and zero mismatches across 8
precision fields for 12,103 Consumption rows.

These are local results only. Production backfill remains pending.

## 6. Production migration state

At inspection, production had 22 applied migrations. The latest applied
migration was `20261225154000_add_manual_entry_metadata_columns`.

  Migration                                                State at handover
  -------------------------------------------------------- -------------------
  `20261225000000_add_petpooja_inventory_invoices`         Applied
  `20261225154000_add_manual_entry_metadata_columns`       Applied
  `20261226120000_add_superuser_role`                      Pending
  `20261227010000_add_consumption_items_and_raw_payload`   Pending
  `20261227020000_add_purchase_items_and_raw_payload`      Pending
  `20261227030000_align_consumption_item_precision`        Pending

Production `AppRole` labels previously inspected: `admin`, `manager`,
`operator`, `operation_manager`, `staff`. `superuser` was not present at
that time.

All six migration directories exist in the VPS checkout. The three
pending migrations have not been applied.

### Migration safety gate

Before migration: 1. Inspect exact SQL for every pending migration. 2.
Confirm exact Prisma CLI/client version from lockfile and runtime image.
3. Confirm migration command targets the intended production database.
4. Re-check migration status immediately before applying. 5. Use
production `prisma migrate deploy`, never `prisma migrate dev`. 6.
Capture and inspect full output. 7. Verify migration history, enum,
tables, columns, precision, and data afterward.

## 7. Fresh pre-deployment backup

Backup folder:

`/opt/backups/gulmohar-analytics/20261227_060246_predeploy_e817f0d`

This is a new timestamped folder under the existing backup root. It does
not replace earlier backups.

Contents:

``` text
20261227_060246_predeploy_e817f0d/
├── SHA256SUMS
├── config/
│   ├── app.env
│   ├── compose.prod.yaml
│   ├── compose.sync.yaml
│   ├── compose.sync.yaml.bak-before-egress
│   └── petpooja-sync.env
├── database/
│   ├── gulmohar_analytics.dump
│   └── gulmohar_analytics.dump.toc.txt
├── docker/
│   └── gulmohar-analytics-current-image.tar.gz
└── metadata/
    └── release-info.txt
```

Backup directories were created with restrictive permissions (`700`);
config files and release metadata were set to `600`.

### Database archive checks

-   Database: `gulmohar_analytics`.
-   Custom-format PostgreSQL dump, approximately 4.4 MB.
-   Produced by PostgreSQL 18.6 tools.
-   Host lacked `pg_restore`; dump was copied into `shared-postgres` for
    archive inspection.
-   `pg_restore --list` succeeded.
-   TOC listing: 276 lines, 265 archive entries.
-   Listing saved as `database/gulmohar_analytics.dump.toc.txt`.

This validates archive readability/listing, not a full restore test.

Temporary copy in the database container: -
`/tmp/gulmohar_predeploy.dump` - `/tmp/gulmohar-predeploy-toc.txt`

Do not remove these until deployment and backup checks are complete and
cleanup is deliberately approved.

### Application image archive

Previous application image:
`sha256:415cba0116bd66ed06e1f0cab65129302c8008c985dc0c355313879fe47cbedb`

Saved to `docker/gulmohar-analytics-current-image.tar.gz`. `gzip -t`
completed successfully.

### SHA-256 checkpoint

Manifest generated as `SHA256SUMS` for files in `database`, `config`,
`docker`, and `metadata`.

Verification command:

``` bash
BACKUP_DIR="/opt/backups/gulmohar-analytics/20261227_060246_predeploy_e817f0d"
sudo bash -c "cd '$BACKUP_DIR' && sha256sum -c SHA256SUMS"
```

All nine entries returned `OK`:

``` text
config/app.env: OK
config/compose.prod.yaml: OK
config/compose.sync.yaml: OK
config/compose.sync.yaml.bak-before-egress: OK
config/petpooja-sync.env: OK
database/gulmohar_analytics.dump: OK
database/gulmohar_analytics.dump.toc.txt: OK
docker/gulmohar-analytics-current-image.tar.gz: OK
metadata/release-info.txt: OK
```

If any backup file is changed, regenerate the manifest and verify it
again. Do not casually modify backup contents.

### Earlier recovery point

A separate comprehensive backup exists at:

`/opt/backups/gulmohar-analytics/20261226-superuser-predeploy/`

It was previously reported to include database dump, PostgreSQL globals,
configs/environment files, Compose files, source archive, app image,
sync state, Git metadata/patch, systemd files, PostgreSQL infrastructure
backup, and checksums. Checksums and archive integrity were verified
then; it was not a full restore test. Preserve it and all older backups.

## 8. Runtime and worker notes

Previously observed running containers: - `gulmohar-analytics` -
`edutoofan` - `shared-postgres` (healthy)

Old app container start time previously observed:
`2026-12-25T10:38:33.82516375Z`.

A stale Prisma check image exists:
`sha256:16b860a6ee87f6b6b52dcd2c0bb618bddfb1932e6e0f578d3464ffcf222c0a4a`
It was built on 13 December. **Do not use it for current-release
migrations.**

Petpooja worker uses systemd service/timer, scheduled at 23:00
`Asia/Kolkata`. Confirm its image/dependency behavior before changing
images. Do not unnecessarily restart or disable the worker or timer.

## 9. Package scripts inspected

The VPS `package.json` was read. Relevant scripts:

``` json
{
  "db:migrate": "prisma migrate dev",
  "db:deploy": "prisma migrate deploy",
  "db:status": "prisma migrate status",
  "db:generate": "prisma generate",
  "petpooja:sync": "tsx scripts/petpooja-sync.ts"
}
```

Declared versions include: - `prisma`: `^6.19.3` - `@prisma/client`:
`^6.19.3` - `next`: `16.3.4` - `react`: `19.2.8`

The exact locked/installed Prisma version has not yet been confirmed.
Lockfile and Docker build/runtime setup have not yet been inspected.

Production migration script is `db:deploy` (`prisma migrate deploy`).
`db:migrate` is `prisma migrate dev` and must not be used in production.

## 10. Exact resume point

The last completed action was reading `package.json`. No new image
build, migration, app restart, or production backfill has occurred.

**Next command --- read-only lockfile and Dockerfile inventory:**

``` bash
cd /opt/apps/gulmohar-analytics

ls -1 | grep -E '^(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Dockerfile|Dockerfile\..*)$'
```

Share the output before taking the next step.

Then proceed one step at a time: 1. Identify package manager and
lockfile. 2. Confirm exact locked Prisma CLI and client versions. 3.
Inspect Dockerfiles and Compose build/image definitions without exposing
secrets. 4. Inspect all pending migration SQL. 5. Re-check Git status,
release commit, database health, containers, and migration status. 6.
Determine the safest migration execution method using the exact release
code and intended production DB. 7. Build the new image without
restarting the live app. 8. Verify image identity and Prisma runtime. 9.
Apply only reviewed migrations with `prisma migrate deploy`. 10. Verify
migration history and schema. 11. Deploy/recreate only the Gulmohar app
service, preserving local Compose changes. 12. Verify app health, logs,
login, Superuser authorization, dashboards, and existing functionality.
13. Verify worker/timer configuration remains intact. 14. Run production
backfill only after schema and app verification, following the approved
plan and controlled batches. 15. Run post-deployment integrity checks
and create a post-deployment backup.

Stop on unexpected output. Do not skip ahead through an unexplained
failure.

## 11. Deployment checklist

### Pre-migration

-   [x] Release commit checked out on VPS.
-   [x] VPS `HEAD` matches `origin/main`.
-   [x] Intentional Compose changes preserved.
-   [x] Fresh database dump created.
-   [x] Dump archive listing validated.
-   [x] Existing app image archived.
-   [x] Image archive gzip test passed.
-   [x] Environment/config copies secured.
-   [x] SHA-256 manifest generated.
-   [x] All nine SHA-256 checks passed.
-   [ ] Lockfile and exact Prisma version verified.
-   [ ] Docker build/runtime inspected.
-   [ ] Pending migration SQL reviewed.
-   [ ] Final pre-migration database status checked.

### Deployment and post-deployment

-   [x] New release image built and verified.
-   [ ] Production migrations applied.
-   [ ] Migration history and schema verified.
-   [x] Only Gulmohar app service deployed.
-   [x] App startup and HTTP endpoints verified (login/business smoke tests remain pending).
-   [ ] Login and role permissions verified.
-   [ ] Superuser and ADMIN restrictions verified.
-   [ ] Existing dashboards/reports verified.
-   [x] Petpooja timer verified enabled and active.
-   [ ] Requested production backfill dates processed; older sales recovery state remains unresolved.
-   [ ] Post-deployment integrity checks passed.
-   [ ] Post-deployment backup created and checksummed.

## 12. Key references

  ----------------------------------------------------------------------------------------------------------------------
  Purpose                             Path
  ----------------------------------- ----------------------------------------------------------------------------------
  VPS repository                      `/opt/apps/gulmohar-analytics`

  Production Compose                  `/opt/apps/gulmohar-analytics/compose.prod.yaml`

  Worker Compose                      `/opt/apps/gulmohar-analytics/compose.sync.yaml`

  App env                             `/opt/apps/gulmohar-analytics/.env`

  Worker env                          `/etc/gulmohar-analytics/petpooja-sync.env`

  Worker state                        `/opt/data/gulmohar-analytics/petpooja-sync/`

  Backup root                         `/opt/backups/gulmohar-analytics`

  Fresh backup                        `/opt/backups/gulmohar-analytics/20261227_060246_predeploy_e817f0d`

  Previous comprehensive backup       `/opt/backups/gulmohar-analytics/20261226-superuser-predeploy/`

  Purchase/Consumption plan           `docs/purchase-consumption-restructure/purchase-consumption-restructure-plan.md`
  ----------------------------------------------------------------------------------------------------------------------

## 13. Latest production handover — 29 December 2026

**Deployment status: application release deployed and HTTP checks passed.**

| Item | Verified result |
|---|---|
| VPS | `srv2135500` |
| Repository | `/opt/apps/gulmohar-analytics` |
| Branch | `main` |
| Previous commit | `76aeb22` |
| Deployed commit | `c986cff` |
| App container | `gulmohar-analytics` |
| Port mapping | `127.0.0.1:8100` → container port `3000` |
| Build | Docker image built successfully |
| Runtime | Next.js 16.3.4 started without errors |
| Local HTTP | `http://127.0.0.1:8100` returned HTTP 307 redirect to `/login` |
| Public HTTPS | `https://gulmohar.macific.com` returned HTTP 307 redirect to `/login` |

The expected unauthenticated `/login` redirect confirms the application endpoint responded. It does **not** confirm successful login or role/workflow testing.

### Production data backfill

All three datasets have records through 28 December 2026:

| Dataset | Latest date | Total records |
|---|---:|---:|
| Sales orders | 28 Dec 2026 | 16,294 |
| Purchase invoices | 28 Dec 2026 | 814 |
| Consumption invoices | 28 Dec 2026 | 1,397 |

Backfill activity for 27–28 December: 1,142 sales orders processed with zero failed orders; 26 purchase records and 30 consumption records upserted.

**Outstanding sales recovery warning:** the sales backfill reported `recovery_required` because older pending dates remain in saved state from November and December. The requested 27–28 December dates succeeded, but the older recovery state is not confirmed cleared. 70 unmapped sales items also require separate review. Do not describe sales recovery as fully reconciled.

### Petpooja scheduler

`gulmohar-petpooja-sync.timer` was verified as `enabled` and `active`. It is the daily 23:00 Asia/Kolkata systemd timer. Do not manually start the oneshot worker for routine verification; inspect timer/service status and logs when needed.

### Migration caveat

The incoming release from `76aeb22` to `c986cff` contained no new Prisma migration files. However, the older handover listed four migrations as pending at the 27 December inspection. A fresh production `prisma migrate status` was **not** completed during this release. Therefore, current migration state remains unverified; do not claim all historical pending migrations were applied or that the database has no pending migrations. The app runtime does not contain Prisma CLI; do not accept an unpinned `npx prisma` download inside it.

### Remaining checks

- [ ] Verify successful browser login and changed workflows.
- [ ] Re-check production migration status with the pinned Prisma 6.19.3 migration-capable image/workflow before any future migration.
- [ ] Review/resolve older sales `recovery_required` dates.
- [ ] Review 70 unmapped sales items.
- [ ] Record a post-deployment backup only after its exact path and validation are confirmed.

Preserve the VPS-local Compose changes and backup history. Do not disturb shared PostgreSQL or EduToofan.


For Restart the daily scheduler
Our established scheduler is an Ubuntu systemd timer, scheduled daily at 11:00 PM IST. We should start the timer, not manually run the service. 

Run:
sudo systemctl start gulmohar-petpooja-sync.timer


Now let's verify that the daily scheduler is active and check its next execution time.

Run:
sudo systemctl status gulmohar-petpooja-sync.timer --no-pager



One final check: Let's verify the service configuration is enabled and the timer will persist across VPS reboots.

Run:
sudo systemctl is-enabled gulmohar-petpooja-sync.timer


Let's perform the final verification.

Run:
sudo systemctl is-enabled gulmohar-petpooja-sync.timer && sudo systemctl is-active gulmohar-petpooja-sync.timer


Expected output:
enabled
active