# Gulmohar Analytics — Production Deployment Record

_Last updated: 29 December 2026_

This document records the production VPS configuration, deployment paths, database setup, external worker configuration, and recovery information established during the fresh deployment.

> **Security:** This document intentionally excludes passwords, API keys, database connection strings, private keys, and session secrets. Store those separately in a password manager or secrets vault. Do not commit `.env` files or secrets to Git.

## 1. VPS and application

| Setting | Value |
|---|---|
| VPS hostname | `srv2135500` |
| Public IPv4 | `189.72.146.40` |
| SSH user | `dhanil` |
| Operating system | Ubuntu 24.04.5 |
| Application directory | `/opt/apps/gulmohar-analytics` |
| Git repository | `git@github-gulmohar:dhanilkumart/gulmohar-analytics.git` |
| Production branch | `main` |
| Deployed commit at record time | `7862b7e6865e7c4f0eb92bc64610974004952b1c` |
| Public URL | `https://gulmohar.macific.com` |
| Reverse proxy | Host Nginx |
| App container | `gulmohar-analytics` |
| App binding | `127.0.0.1:8100` → container port `3000` (verified 29 Dec 2026) |

## 2. PostgreSQL infrastructure

| Setting | Value |
|---|---|
| PostgreSQL container | `shared-postgres` |
| PostgreSQL image | `postgres:18` |
| Internal port | `5432` |
| Database | `gulmohar_analytics` |
| Application role | `gulmohar_app` |
| Docker network | `shared-db-net` |
| Docker volume | `postgres_data` |
| PostgreSQL Compose file | `/opt/infrastructure/postgres/compose.yaml` |

**Important:** PostgreSQL is shared infrastructure. The `shared-postgres` container and `postgres_data` volume also support other services. Do not remove, recreate, upgrade, or restart this infrastructure as part of an ordinary Gulmohar application deployment. Do not modify the EduToofan service.

## 3. Application and worker configuration files

| Purpose | Path |
|---|---|
| Application environment | `/opt/apps/gulmohar-analytics/.env` |
| Application Compose | `/opt/apps/gulmohar-analytics/compose.prod.yaml` |
| Petpooja worker Compose | `/opt/apps/gulmohar-analytics/compose.sync.yaml` |
| External worker environment | `/etc/gulmohar-analytics/petpooja-sync.env` |
| Worker systemd service | `/etc/systemd/system/gulmohar-petpooja-sync.service` |
| Worker systemd timer | `/etc/systemd/system/gulmohar-petpooja-sync.timer` |
| Worker state directory | `/opt/data/gulmohar-analytics/petpooja-sync/` |
| PostgreSQL Compose | `/opt/infrastructure/postgres/compose.yaml` |

Preserve the external worker environment, systemd unit files, and worker state directory when replacing or recloning the application directory.

The worker state directory contains synchronization state and history. Do not delete or reset it during a normal code deployment.

## 4. Petpooja worker schedule

The existing systemd timer is configured for a daily run at **23:00 Asia/Kolkata**, with persistent execution enabled and no randomized delay.

The worker is a systemd oneshot service. Its configured invocation is:

```bash
docker compose \
  --env-file /etc/gulmohar-analytics/petpooja-sync.env \
  -f /opt/apps/gulmohar-analytics/compose.sync.yaml \
  run --rm --no-deps \
  --name gulmohar-petpooja-sync-scheduled \
  petpooja-sync --daily
```

**Latest verification (29 December 2026):** `gulmohar-petpooja-sync.timer` is `enabled` and `active`. This confirms systemd has the timer enabled and currently active. The established daily schedule remains 23:00 Asia/Kolkata. Do not manually run the oneshot service as a substitute for timer verification.

Useful inspection commands:

```bash
systemctl status gulmohar-petpooja-sync.timer
systemctl status gulmohar-petpooja-sync.service
systemctl list-timers --all | grep gulmohar
```

The following is the enable command for a future recovery only; the timer is already enabled as of 29 December 2026:

```bash
sudo systemctl enable --now gulmohar-petpooja-sync.timer
```

Do not start the worker while the database is being rebuilt or before required master data is imported.

## 5. Production organization and outlet

The production bootstrap created these records:

| Setting | Value |
|---|---|
| Organization code | `AG` |
| Organization name | `Ashirvad Gulmohar` |
| Outlet code | `KOZ-001` |
| Outlet name | `Ashirvad Gulmohar - Kozhikode 1` |
| Petpooja Rest ID | `9780nusx` |
| Initial departments | Kitchen (`D01`), Service (`D02`) |
| Initial administrator username | `admin` |
| Initial administrator display name | `Administrator` |

The administrator username and display name were corrected after bootstrap. The existing account ID, password hash, and outlet assignment were preserved during that correction. The admin password is not recorded here.

## 6. Database backup and rebuild record

A custom-format PostgreSQL dump was created before the database was dropped and recreated.

| Detail | Value |
|---|---|
| Backup file | `/opt/backups/gulmohar-analytics/gulmohar_analytics_20261213_182046.dump` |
| Backup size reported | 1.6 MB |
| Archive format | PostgreSQL custom format |
| Archive TOC entries | 250 |
| Integrity check | `pg_restore --list` succeeded |
| Database recreated | `gulmohar_analytics` |
| New database owner | `gulmohar_app` |

The backup is stored on the same VPS. For disaster recovery, keep a separate encrypted copy outside the VPS.

### Backup command

```bash
sudo bash -c '
set -e
BACKUP_DIR="/opt/backups/gulmohar-analytics"
BACKUP_FILE="$BACKUP_DIR/gulmohar_analytics_$(date +%Y%m%d_%H%M%S).dump"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

docker exec -u postgres shared-postgres \
  pg_dump -Fc -d gulmohar_analytics > "$BACKUP_FILE"

test -s "$BACKUP_FILE"
chmod 600 "$BACKUP_FILE"
ls -lh "$BACKUP_FILE"
'
```

### Backup archive verification

```bash
sudo bash -c '
set -e
docker exec -i shared-postgres pg_restore --list \
  < /opt/backups/gulmohar-analytics/gulmohar_analytics_20261213_182046.dump \
  > /tmp/gulmohar-backup-contents.txt

echo "Backup archive is readable."
echo "Entries: $(wc -l < /tmp/gulmohar-backup-contents.txt)"
head -12 /tmp/gulmohar-backup-contents.txt
'
```

### Restore caution

A restore can overwrite or conflict with existing database objects. Confirm the target database and recovery objective before restoring. Do not restore this old dump over the newly rebuilt production database unless explicitly intended.

## 7. Deployment state at the time of writing

| Task | Status |
|---|---|
| Fresh Git clone | Complete |
| Production `.env` recreated | Complete |
| App and worker images built | Complete |
| Database backup created | Complete |
| Backup archive integrity checked | Complete |
| Production database dropped and recreated | Complete |
| 20 Prisma migrations applied | Complete |
| Production bootstrap completed | Complete |
| Admin username/display name corrected | Complete |
| Master data import | Pending |
| Application startup | Pending |
| Login verification | Pending |
| Petpooja worker verification | Pending |
| Daily timer re-enabled and verified | Pending |

The app and Petpooja worker had not yet been started at the time of this record.

## 8. Deployment commands

Run commands from the application directory unless stated otherwise.

### Check repository state

```bash
cd /opt/apps/gulmohar-analytics
git status --short --branch
git rev-parse HEAD
```

### Validate application Compose configuration

```bash
cd /opt/apps/gulmohar-analytics
sudo docker compose -f compose.prod.yaml config -q
```

### Validate worker Compose configuration

```bash
cd /opt/apps/gulmohar-analytics
sudo docker compose \
  --env-file /etc/gulmohar-analytics/petpooja-sync.env \
  -f compose.sync.yaml config -q
```

### Apply Prisma migrations

The migration-capable builder image was tagged `gulmohar-prisma-check:latest` during this deployment.

```bash
cd /opt/apps/gulmohar-analytics
sudo docker run --rm \
  --network shared-db-net \
  --env-file .env \
  --entrypoint npm \
  gulmohar-prisma-check:latest run db:deploy
```

### Run production bootstrap

Only run this when intentionally initializing the production database and after verifying the environment settings.

```bash
cd /opt/apps/gulmohar-analytics
sudo docker run --rm \
  --network shared-db-net \
  --env-file .env \
  --entrypoint npm \
  gulmohar-prisma-check:latest run db:bootstrap
```

The bootstrap requires `CONFIRM_PRODUCTION_BOOTSTRAP=YES` and a valid `PROD_ADMIN_PASSWORD`. It is designed to preserve the password hash of an already existing admin account.

## 9. Important deployment safeguards

1. **Never delete the application directory before preserving its `.env` and any required deployment data.** Prefer deploying into a new release directory or explicitly preserving external configuration.
2. Do not remove or recreate `shared-postgres` or the `postgres_data` volume during an application deployment.
3. Do not touch the EduToofan container or its configuration.
4. Preserve `/etc/gulmohar-analytics/` and `/opt/data/gulmohar-analytics/petpooja-sync/`.
5. Keep the worker stopped while the database is being rebuilt or master data is incomplete.
6. Do not run `prisma migrate reset` or `DROP DATABASE` as routine deployment commands.
7. Do not commit `.env`, worker environment files, credentials, private keys, or database dumps to Git.
8. Before destructive database operations, create and verify a backup and confirm the exact target database.
9. After restoring or rebuilding the database, verify the application login and worker behavior before enabling scheduled synchronization.
10. Rotate credentials that were exposed during troubleshooting.

## 10. Secrets checklist — store separately

Keep the actual values in a password manager or secrets vault, not in this Markdown file.

- [ ] VPS SSH private key and access method
- [ ] PostgreSQL administrator username/password
- [ ] `gulmohar_app` database credentials / connection string
- [ ] Application `SESSION_SECRET`
- [ ] Production administrator password
- [ ] Petpooja API credentials and tokens
- [ ] GitHub deploy key / SSH access
- [ ] Any webhook token configured for the application

Restrict `.env` permissions. The application environment file was set to owner-only permissions (`600`) during this deployment.

## 11. Related services and boundaries

- `shared-postgres` is shared infrastructure; protect it.
- EduToofan uses the shared PostgreSQL infrastructure and must remain unaffected by Gulmohar deployments.
- Nginx is configured on the host and proxies the public application URL to the local app port.
- The Petpooja worker's systemd configuration and state live outside the application directory and must be preserved.

---

**Maintenance note:** Update this document whenever the VPS address, repository branch/commit, service names, ports, database details, external configuration paths, or worker schedule changes. Never add secret values.


## 12. Latest production release — 29 December 2026

| Item | Result |
|---|---|
| Previous commit | `76aeb22` |
| Deployed commit | `c986cff` |
| Branch | `main` |
| App container | `gulmohar-analytics` |
| Host-to-container port | `127.0.0.1:8100` → `3000` |
| Docker image build | Successful |
| Next.js runtime | 16.3.4, started without errors |
| Local endpoint | HTTP 307 redirect to `/login` |
| Public HTTPS endpoint | HTTP 307 redirect to `/login` |
| Image ID | Not recorded in the available deployment evidence |
| New migration files in release | None between the two commits |
| Current production migration status | Not freshly verified; prior pending migration list must not be assumed resolved |

The HTTP redirects verify endpoint response only. Browser login and changed business workflows have not yet been confirmed.

### Production data backfill snapshot

As of 29 December, sales orders: 16,294 (latest 28 Dec); purchase invoices: 814 (latest 28 Dec); consumption invoices: 1,397 (latest 28 Dec). The 27–28 Dec sales backfill processed 1,142 orders with zero failed orders; purchase and consumption upserts were 26 and 30 respectively. Sales state still reported `recovery_required` for older pending dates, and 70 unmapped sales items require review. Do not mark the sales recovery as fully reconciled.

### Backup record limitation

The previously documented 27 December pre-deployment backup remains a historical backup. No exact 29 December post-deployment backup path or checksum result is recorded here.
