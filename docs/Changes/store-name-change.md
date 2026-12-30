# Gulmohar Branding Rename — VPS Deployment Runbook

**Purpose:** Deploy the local branding changes from `Ashirvad Gulmohar` to `Gulmohar Analytics` / `Gulmohar Restaurant` on the production VPS, including the existing database records.

**Status:** VPS audit completed. No branding-related changes were made on the VPS during the audit. Use this runbook only during the approved deployment window after the client review.

## 1. Change summary

| Purpose | New value |
|---|---|
| Application / brand name | `Gulmohar Analytics` |
| Brand initials / user icon fallback | `GA` |
| Restaurant name | `Gulmohar Restaurant` |
| Outlet name | `Gulmohar Restaurant - Kozhikode 1` |

Existing database codes remain unchanged:
- Organization code: `AG`
- Outlet code: `KOZ-001`

**Important:** `GA` is the new UI brand initials. It is not a request to change the database organization code `AG`. Keep both database codes unchanged for this task.

## 2. Local codebase changes reported by Codex

| File | Reported change |
|---|---|
| `src/config/restaurant.ts` | Added `brandName: "Gulmohar Analytics"` and `brandInitials: "GA"`, alongside `name: "Gulmohar Restaurant"` and `outletCode: "KOZ-001"`. |
| `src/components/layout/user-menu.tsx` | Replaced hardcoded `AG` fallback initials with `restaurantConfig.brandInitials`. |
| `prisma/seeds/seed.prod.ts` | Updated seed names. |
| `prisma/seeds/seed.dev.ts` | Updated development seed names. |
| `prisma/seeds/verify-operator-api.ts` | Updated outlet fixture names. |
| `tests/restaurant-context.test.ts` | Updated name-related test expectations. |
| `tests/seed-prod.test.ts` | Updated seed-related test expectations. |

Codex reported `npx tsc --noEmit` passed.

### Local database change reported by Codex

The local PostgreSQL database outlet names were updated for `OP-OUTLET-A` and `OP-OUTLET-B`, each reporting `UPDATE 1`.

The production database is separate and still has the old names, as confirmed in the audit.

Before deployment, review the actual Git diff and tests, and make sure all intended changes and this runbook are committed and pushed to `origin/main`.

## 3. Production VPS audit findings

### Server and application

| Item | Audited value |
|---|---|
| Project directory | `/opt/apps/gulmohar-analytics` |
| Branch | `main` |
| Audited current commit | `95ddd9956b28d347f18f8c544e6bc9228a6cfcf4` |
| Production Compose file | `compose.prod.yaml` |
| Application container | `gulmohar-analytics` |
| Application image | `gulmohar-analytics-gulmohar-analytics` |
| Database container | `shared-postgres` |
| Database | `gulmohar_analytics` |

### Exact production database records

These were obtained using a read-only query.

**Organization**

| Field | Value |
|---|---|
| ID | `7d0d10e6-fa40-4dad-b4d4-100388483208` |
| Code | `AG` |
| Current name | `Ashirvad Gulmohar` |
| Planned name | `Gulmohar Analytics` |

**Outlet**

| Field | Value |
|---|---|
| ID | `52fce347-0c06-4c25-917f-7b4d0911cad4` |
| Code | `KOZ-001` |
| Current name | `Ashirvad Gulmohar - Kozhikode 1` |
| Planned name | `Gulmohar Restaurant - Kozhikode 1` |

The audit returned one organization and one outlet. The SQL in this runbook targets these exact records; it does not use a broad `LIKE '%Ashirvad%'` filter.

### Git working tree

At audit time:

```text
main
95ddd9956b28d347f18f8c544e6bc9228a6cfcf4
 M compose.prod.yaml
 M compose.sync.yaml
?? compose.sync.yaml.bak-before-egress
```

**Critical:** Preserve all three VPS-local entries. Do not overwrite, reset, stash, clean, delete, or replace these files or modifications. They contain VPS-specific configuration.

### Running containers at audit time

| Container | Image | Status | Port |
|---|---|---|---|
| `gulmohar-analytics` | `gulmohar-analytics-gulmohar-analytics` | Running | `127.0.0.1:8100` → `3000` |
| `edutoofan` | `edutoofan-edutoofan` | Running | `127.0.0.1:8000` → `8000` |
| `shared-postgres` | `postgres:18` | Up, healthy | Internal `5432` |

The production Compose file defines only the `gulmohar-analytics` service.

### Audited Compose configuration

```yaml
services:
  gulmohar-analytics:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: gulmohar-analytics
    restart: unless-stopped
    env_file:
      - .env
    ports:
      - "127.0.0.1:8100:3000"
    networks:
      - default
      - shared-db-net

networks:
  shared-db-net:
    external: true
    name: shared-db-net
```

This records the configuration observed during the audit. The actual VPS file has local modifications. **Do not replace the VPS file with this example.**

### Environment file

| Item | Audited value |
|---|---|
| Path | `/opt/apps/gulmohar-analytics/.env` |
| Exists | Yes |
| Permissions | `600` |
| Owner / group | `dhanil:dhanil` |
| Size at audit | 1,148 bytes |

Preserve `.env`. Do not expose, overwrite, or regenerate its secrets for this branding change.

### Petpooja sync status

The service check showed:

```text
gulmohar-petpooja-sync.service
Loaded: loaded (/etc/systemd/system/gulmohar-petpooja-sync.service; disabled; preset: enabled)
Active: inactive (dead)
TriggeredBy: gulmohar-petpooja-sync.timer
```

This may be normal between scheduled runs. The branding change does not require touching the sync service or timer. Do not start, stop, enable, disable, or restart them for this task.

### HTTP baseline

The local HTTP check returned:

```text
HTTP Status: 307
```

Command:

```bash
curl -sS -o /dev/null -w 'HTTP Status: %{http_code}\\n' http://127.0.0.1:8100
```

A 307 redirect is consistent with an unauthenticated request being redirected, for example to login. Compare the post-deployment response; do not treat 307 alone as a failure.

## 4. Deployment safety rules

1. Do not run `docker compose down`.
2. Do not restart or recreate `shared-postgres`.
3. Do not restart or recreate `edutoofan`.
4. Do not touch the Petpooja sync service or timer.
5. Do not overwrite `.env`.
6. Do not overwrite or reset `compose.prod.yaml` or `compose.sync.yaml`.
7. Do not remove `compose.sync.yaml.bak-before-egress`.
8. Do not run `git reset --hard`, `git clean`, or broad cleanup commands.
9. Do not run Prisma seed scripts against production.
10. Do not drop, recreate, truncate, or reset the production database.
11. Recreate only `gulmohar-analytics`, using the production Compose file and `--no-deps`.
12. If a command reports a conflict or unexpected change, stop and inspect. Do not force it through.

## 5. Planned deployment steps

Run only during the approved deployment window, after the client review and after the updated code is pushed to `origin/main`.

### Step 1 — Check current VPS state

```bash
cd /opt/apps/gulmohar-analytics
git branch --show-current
git rev-parse HEAD
git status --short
```

Expected branch: `main`. Expect the three known local Compose entries listed in Section 3. If additional or different changes appear, stop and investigate. Do not reset or clean them.

### Step 2 — Fetch and verify the approved release

```bash
git fetch origin
git log -1 --oneline origin/main
```

Confirm `origin/main` contains the approved branding changes and this runbook. Before pulling, ensure the incoming release does not modify the VPS-local Compose files. If it does, stop and resolve the deployment approach without overwriting VPS configuration.

### Step 3 — Pull the approved release

```bash
git pull --ff-only origin main
```

Use this only if Git can fast-forward safely. If Git refuses, stop. Do not use reset, force, stash, or checkout to bypass the refusal.

Then check:

```bash
git rev-parse HEAD
git status --short
```

The three known VPS-local Compose entries must remain present and preserved.

### Step 4 — Confirm the production service and image

```bash
sudo docker compose -f compose.prod.yaml config --services
sudo docker compose -f compose.prod.yaml config --images
```

Expected service: `gulmohar-analytics`

Expected image: `gulmohar-analytics-gulmohar-analytics`

Stop if the output differs unexpectedly.

### Step 5 — Build only the application image

```bash
sudo docker compose -f compose.prod.yaml build gulmohar-analytics
```

Wait for a successful build. Do not continue if it fails. Do not change the Compose file or `.env`.

### Step 6 — Recreate only the application container

```bash
sudo docker compose -f compose.prod.yaml up -d --no-deps --force-recreate gulmohar-analytics
```

This is intentionally scoped to the application. Do not use `docker compose down` or bring up the whole stack.

### Step 7 — Check application startup

```bash
sudo docker ps --filter name=gulmohar-analytics
sudo docker logs --tail 100 gulmohar-analytics
```

Confirm the container is running and Next.js reports ready. If startup errors appear, stop and investigate.

### Step 8 — Recheck exact production database rows

```bash
sudo docker exec -i shared-postgres sh -c 'psql -U "$POSTGRES_USER" -d gulmohar_analytics -c "SELECT id, code, name FROM organizations; SELECT id, code, name FROM outlets;"'
```

Before updating, confirm that the old names, IDs, and codes still match Section 3. If anything differs, stop and revise the plan. Do not use a broad name filter.

### Step 9 — Update the two exact database names

Run only after the exact old records are confirmed. This guarded transaction updates only the two audited rows. It raises an error and rolls back if either row does not match exactly once.

```bash
sudo docker exec -i shared-postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d gulmohar_analytics' <<'SQL'
BEGIN;

DO $$
DECLARE
  org_count integer;
  outlet_count integer;
BEGIN
  UPDATE organizations
  SET name = 'Gulmohar Analytics'
  WHERE id = '7d0d10e6-fa40-4dad-b4d4-100388483208'
    AND code = 'AG'
    AND name = 'Ashirvad Gulmohar';

  GET DIAGNOSTICS org_count = ROW_COUNT;
  IF org_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one organization update; updated %', org_count;
  END IF;

  UPDATE outlets
  SET name = 'Gulmohar Restaurant - Kozhikode 1'
  WHERE id = '52fce347-0c06-4c25-917f-7b4d0911cad4'
    AND code = 'KOZ-001'
    AND name = 'Ashirvad Gulmohar - Kozhikode 1';

  GET DIAGNOSTICS outlet_count = ROW_COUNT;
  IF outlet_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one outlet update; updated %', outlet_count;
  END IF;
END $$;

SELECT id, code, name FROM organizations;
SELECT id, code, name FROM outlets;

COMMIT;
SQL
```

The SQL changes only the `name` columns. UUIDs and codes remain unchanged. If the command fails before commit, the transaction is rolled back. Inspect the error and current rows before retrying.

**Do not change organization code `AG` to `GA`.** `GA` is the UI brand initials configured in code, not a database code migration.

### Step 10 — Verify the application

```bash
curl -sS -o /dev/null -w 'HTTP Status: %{http_code}\\n' http://127.0.0.1:8100
sudo docker logs --tail 100 gulmohar-analytics
```

Compare the HTTP response with the 307 baseline. Open the public application, sign in, and verify:
- Brand name is `Gulmohar Analytics`.
- Restaurant name is `Gulmohar Restaurant`.
- User fallback initials show `GA`.

### Step 11 — Confirm other services and local configuration remain untouched

```bash
sudo docker ps --format "table {{.Names}}\\t{{.Image}}\\t{{.Status}}\\t{{.Ports}}"
git status --short
```

Confirm PostgreSQL and EduToofan remain running and healthy. Confirm the three VPS-local Compose entries remain present.

## 6. Data safety

The SQL targets one organization and one outlet by exact UUID, code, and old name. It changes only the `name` fields.

- Both UUIDs remain unchanged.
- Organization code `AG` remains unchanged.
- Outlet code `KOZ-001` remains unchanged.
- No records are deleted or recreated.
- Sales, purchases, consumption, wastage, users, Petpooja identifiers, and other business records are not modified.
- Do not rerun seeds or reset the database.

The application uses internal IDs for relationships, so changing these names should not break those relationships.

## 7. Rollback notes

### Application build or startup failure

Stop and inspect build output and application logs. Do not change the database names unless the new application is running correctly.

An earlier deployment backup was created on 29 December:

```text
/opt/backups/gulmohar-analytics/20261229_112652_predeploy_95ddd99
```

It contains a previous application image archive, database dump, configuration copies, release metadata, and checksums. Checksum verification passed when it was created. This backup predates the branding deployment. Inspect its contents and confirm the correct image/tag before using it. Do not blindly restore the database dump or replace VPS configuration files.

### Database update failure

The guarded SQL transaction is atomic. If it raises an exception before commit, PostgreSQL rolls back the transaction. Recheck the rows before retrying.

### If rollback is required after the names were changed

Coordinate application rollback with database names. A previous app version may expect the old labels. If an approved rollback requires restoring the old names, use a guarded transaction targeting the same IDs and codes, and only when the new names are present:

```sql
BEGIN;

UPDATE organizations
SET name = 'Ashirvad Gulmohar'
WHERE id = '7d0d10e6-fa40-4dad-b4d4-100388483208'
  AND code = 'AG'
  AND name = 'Gulmohar Analytics';

UPDATE outlets
SET name = 'Ashirvad Gulmohar - Kozhikode 1'
WHERE id = '52fce347-0c06-4c25-917f-7b4d0911cad4'
  AND code = 'KOZ-001'
  AND name = 'Gulmohar Restaurant - Kozhikode 1';

SELECT id, code, name FROM organizations;
SELECT id, code, name FROM outlets;

COMMIT;
```

Verify that exactly one row was changed by each update before committing. Do not restore the entire database for a name-only change.

## 8. Audit commands already executed

| Purpose | Command |
|---|---|
| Inspect organization and outlet rows | `sudo docker exec -i shared-postgres sh -c 'psql -U "$POSTGRES_USER" -d gulmohar_analytics -c "SELECT id, code, name FROM organizations; SELECT id, code, name FROM outlets;"'` |
| Check Git branch, commit, and status | `git branch --show-current && git rev-parse HEAD && git status --short` |
| List containers and ports | `sudo docker ps --format "table {{.Names}}\\t{{.Image}}\\t{{.Status}}\\t{{.Ports}}"` |
| Check Compose services | `sudo docker compose -f compose.prod.yaml config --services` |
| Check Compose image | `sudo docker compose -f compose.prod.yaml config --images` |
| Inspect Compose settings | `grep` command against `compose.prod.yaml` |
| Check `.env` metadata | `sudo stat -c 'Permissions: %a | Owner: %U | Group: %G | Size: %s bytes' .env` |
| Inspect Compose file | `sudo sed -n '1,25p' compose.prod.yaml` |
| Check Petpooja service status | `sudo systemctl status gulmohar-petpooja-sync.service --no-pager -l` |
| Check HTTP baseline | `curl -sS -o /dev/null -w 'HTTP Status: %{http_code}\\n' http://127.0.0.1:8100` |

No branding-related SQL update, Git pull, build, container recreation, or configuration edit was performed during this audit.

## 9. Final deployment checklist

- [ ] Local branding changes reviewed and tested.
- [ ] Changes and this runbook committed and pushed to approved `origin/main`.
- [ ] Client review completed and deployment approved.
- [ ] VPS branch, commit, and working tree checked.
- [ ] Three VPS-local Compose entries preserved.
- [ ] Incoming release checked for Compose-file conflicts.
- [ ] Approved `main` release pulled with fast-forward only.
- [ ] Production Compose service and image confirmed.
- [ ] Only `gulmohar-analytics` image built.
- [ ] Only `gulmohar-analytics` container recreated with `--no-deps`.
- [ ] Application startup and logs checked.
- [ ] Exact organization and outlet records rechecked.
- [ ] Guarded SQL transaction completed successfully.
- [ ] New database names verified.
- [ ] Local HTTP response and public application checked.
- [ ] Brand name, restaurant name, and `GA` initials verified in UI.
- [ ] PostgreSQL, EduToofan, and Petpooja sync left untouched.
- [ ] Final Git status checked; VPS-local Compose entries preserved.

**End of runbook.**
