# Gulmohar Insights --- Project Knowledge & Operations Handbook

**Consolidated:** 26 December 2026\
**Purpose:** A working reference for future development, debugging,
deployment, data reconciliation, and operational handover.

> This handbook is based on project context and production audits
> available in the conversation. It contains historical snapshots.
> Always verify current repository, database, API, and VPS state before
> acting. No credentials, tokens, cookies, passwords, or connection
> strings are included.

## 1. Project overview

Gulmohar Insights (also referred to as Gulmohar Analytics) is a
restaurant analytics platform that ingests operational and sales data
from Petpooja and presents it through dashboards.

Known functional areas: - Petpooja sales/order ingestion. - Sales
analytics and dashboard KPIs. - Item performance and top-selling item
analysis. - Food-cost and estimated-contribution reporting. - Canonical
dish grouping and Day Special handling. - Purchase invoice and
consumption ingestion. - Scheduled daily synchronization and historical
backfills. - PostgreSQL-backed application data.

### Business/data definitions to preserve

-   **Food Cost** means dish material cost only; it does not include
    operational costs.
-   The agreed Food Cost definition included cancelled and complimentary
    orders. Verify current implementation before changing it.
-   **Estimated Contribution** displays a rupee amount when available
    and `—` when null. Its calculation was discussed for revision; do
    not assume a proposed formula was implemented.
-   Day Special products are identified from names such as `Ds-...` and
    `Ds - ...`. They remain in source orders and are handled as a
    separate category. Some analytics exclude them; do not globally
    remove them from ingestion.
-   Petpooja names may contain `[D]` and `[T]` suffixes (for example,
    `Tea [D]`, `Tea [T]`). These variants may map to one canonical dish
    while retaining their original product identity.

## 2. Technology and production infrastructure

Known stack: - React / Next.js frontend and TypeScript. - Node.js. -
PostgreSQL and Prisma. - Petpooja API integration. - Docker and Docker
Compose. - Git.

Verify exact versions and current service topology from `package.json`,
lockfile, Dockerfiles, Compose files, and Prisma schema.

Previously recorded VPS: - Ubuntu 24.04.5 LTS. - 2 CPU cores;
approximately 7.8 GiB RAM. - Docker 29.9.3; Docker Compose 5.7.0. -
Project path: `/opt/apps/gulmohar-analytics`.

Known production services: - `gulmohar-analytics` --- application
container. - `shared-postgres` --- shared PostgreSQL container. -
`petpooja-sync` --- one-shot synchronization worker.

Known network/database: - Docker network: `shared-db-net`. - Database:
`gulmohar_analytics`. - Database role: `gulmohar_app`. - Application
port mapping previously recorded: `127.0.0.1:8100:3000`.

Important paths: \| Purpose \| Path \| \|---\|---\| \| Project checkout
\| `/opt/apps/gulmohar-analytics` \| \| Production Compose \|
`/opt/apps/gulmohar-analytics/compose.prod.yaml` \| \| Sync Compose \|
`/opt/apps/gulmohar-analytics/compose.sync.yaml` \| \| Protected worker
env \| `/etc/gulmohar-analytics/petpooja-sync.env` \| \| Worker state on
host \| `/opt/data/gulmohar-analytics/petpooja-sync` \| \| Worker state
in container \| `/state` \|

The protected environment file contains secrets. Never print it, paste
it into chat/logs, commit it, or include its values in documentation.

## 3. Petpooja sales API

Endpoint:

`POST /V1/thirdparty/generic_get_orders/`

Request fields used: - `app_key` - `app_secret` - `access_token` -
`restID` - `order_date` - `refId`

Use protected configuration for credentials. Never hardcode actual
values.

### API behaviour confirmed in the Petpooja support email thread

-   `order_date` follows a T-1 convention for normal daily retrieval.
    Example: passing `2026-03-16` can return complete data for March 15.
-   Petpooja advised calling after the business day closes.
-   Fetching the same date again can return latest statuses and updated
    details.
-   Support stated historical import was available back to 2021 and
    there were no current rate limits at the time of that
    correspondence.
-   Each response can contain up to 1,000 records.
-   For pagination, pass the last record's `refId` as the next request's
    `refId`.
-   Historical date requests may return records spanning two calendar
    days. Petpooja described operational-day behaviour based on order
    creation date and advised clients to filter/manage using the actual
    order date.

These are statements from the support correspondence, not a guarantee
that the API contract cannot change. Confirm with Petpooja if behaviour
changes.

### Observed overlap test

A Postman test showed: - Request `2026-03-16`: 391 records --- 219 with
actual `Order.order_date` March 15 and 172 with actual date March 16. -
Request `2026-03-15`: 436 records --- 217 with actual date March 14 and
219 with actual date March 15.

**Core ingestion rule:** persist each order using its actual
`Order.order_date`, not simply the requested API date. The prior code
audit found the normalizer parsing and persisting the actual order date.

### Pagination behaviour found in the code audit

-   Initial `refId` is empty.
-   Continue requesting pages while a page contains 1,000 records.
-   Use the last order's `refId` as the next cursor.
-   The audited code guarded against missing/repeated cursors and used a
    maximum-page guard (previously observed as 50).

Recheck implementation and current API documentation before changing
pagination.

## 4. Daily sales synchronization

Previously recorded schedule: - Systemd timer:
`/etc/systemd/system/gulmohar-petpooja-sync.timer` - Schedule: 11:00 PM,
`Asia/Kolkata`. - Restaurant closing time: approximately 10:30 PM.

The 30-minute interval after closing was discussed. Petpooja advised
calling after closing, but the available support correspondence does not
prove 30 minutes is always sufficient for every late update. Do not
change schedule/date logic without evidence and approval.

Prior code audit found daily date selection based on: -
`today = istDate(options.now)` in `Asia/Kolkata`. -
`yesterday = today - 1 day`. - Primary dates `[yesterday, today]`,
subject to configured lower bound. - Historical recovery dates handled
separately.

Overlapping retrieval is intended to capture late orders and status
updates. Database upsert should make repeated retrieval safe.

### State files

Known state: - `state.json` --- sales daily/recovery state. -
`inventory-backfill-state.json` --- separate inventory backfill
checkpoint.

A manual sales backfill used a separate `SYNC_HISTORY_DIR` so normal
daily state was isolated. Never reset, delete, truncate, or manually
edit state without inspecting/backing it up and receiving explicit
approval.

### Previously recorded scheduled command (reference only)

``` bash
/usr/bin/docker compose   --env-file /etc/gulmohar-analytics/petpooja-sync.env   -f /opt/apps/gulmohar-analytics/compose.sync.yaml   run --rm --no-deps   --name gulmohar-petpooja-sync-scheduled   petpooja-sync --daily
```

Do not execute unless the task requires it and approval is given.

## 5. Historical sales backfill

The worker supports inclusive `--from` and `--to` date ranges, subject
to implementation bounds.

A successful production backfill for Dec 17--23, 2026 used isolated
state:

``` bash
cd /opt/apps/gulmohar-analytics && sudo docker compose   --env-file /etc/gulmohar-analytics/petpooja-sync.env   -f compose.sync.yaml run --rm --no-deps   -e SYNC_HISTORY_DIR=/state/backfill-20261226   --name gulmohar-petpooja-sales-backfill   petpooja-sync   --from=2026-12-17 --to=2026-12-23
```

This is a historical record, not an instruction to rerun.

Recorded result:

  Requested date      Received     Created     Updated   Failed   Unmapped
  ---------------- ----------- ----------- ----------- -------- ----------
  2026-12-17               495         237         258        0          0
  2026-12-18               481         244         237        0          7
  2026-12-19               519         275         244        0         27
  2026-12-20               634         359         275        0         44
  2026-12-21               583         224         359        0         24
  2026-12-22               472         248         224        0          0
  2026-12-23               501           0         501        0          0
  **Total**          **3,685**   **1,587**   **2,098**    **0**    **102**

The run ended with exit code 0 and no pending dates. Created/updated are
per-request operation counts, not unique order counts; responses
overlap.

Database verification by actual order date:

  Actual order date        Orders
  ------------------- -----------
  2026-12-17                  237
  2026-12-18                  244
  2026-12-19                  275
  2026-12-20                  359
  2026-12-21                  224
  2026-12-22                  248
  2026-12-23                  253
  **Total**             **1,840**

The Dec 23 request returned 501 records: 248 for Dec 22 and 253 for Dec
23. This matches the documented historical overlap behaviour.

## 6. Inventory synchronization and backfill

Inventory integration includes: - Purchase invoices. - Consumption
records.

A production backfill covered Nov 1--Dec 23, 2026: - Processed in 7-day
batches. - 8 Purchase and 8 Consumption batches/calls recorded. -
Separate `inventory-backfill-state.json` checkpoint. - Sales
`state.json` was not modified.

Recorded results: \| Data type \| Fetched/upserted \| \|---\|---:\| \|
Purchases \| 740 \| \| Consumption \| 1,293 \|

Database verification at that time: - Purchases: 740 total. -
Consumption: 1,293 total. - All within requested range. - No null
invoice dates. - Earliest: 2026-11-01. - Latest: 2026-12-23.

These are historical counts; query the database before treating them as
current.

## 7. Ingestion and database behaviour

Prior read-only code audit identified this sales flow: 1.
`scripts/petpooja-daily-sync.ts` 2. `runDailySync()` in
`src/lib/petpooja/daily-sync.ts` 3.
`PetpoojaSyncOrchestrator.syncDate()` 4.
`ScheduledPetpoojaClient.fetchAllOrders()` 5.
`PetpoojaGetOrdersClient.fetchPage()` 6. Normalize each returned order.
7. Persist/upsert sales order and child records.

Previously identified database behaviour: - `SalesOrder` unique
constraint: `[outletId, petpoojaOrderId]`. - Transactional upsert. -
Child records replaced/refreshed for `SalesOrderItem`,
`SalesOrderPartPayment`, and `SalesOrderItemAddon`.

This is intended to make repeated retrieval idempotent while refreshing
changed order details. Confirm against current Prisma schema/service
code before changing.

Interpret sync metrics carefully: - `received`: API records returned. -
`created`: new database orders. - `updated`: existing orders
refreshed. - `failed`: ingestion failures. - `unmappedItems`: mapping
gaps; not automatically failed order ingestion.

Track mapping quality separately from API/ingestion success.

## 8. Canonical dish and Day Special logic

### Canonical dish grouping

Petpooja product variants such as `Tea [D]` and `Tea [T]` may map to one
canonical dish.

Previously discussed schema options: - `canonical_dishes` table plus
`products.canonical_dish_id` UUID FK; or -
`products.canonical_dish_name` text.

Preserve original Petpooja product identity and variant details while
grouping analytics by canonical dish.

Historical mapping snapshot: - Products: 700. - Canonical dishes: 287. -
Multi-variant groups: 226. - Products within those groups: 639.

These counts may have changed.

### Day Special

Detection covers name forms such as `Ds-` and `Ds -`. Day Special items
remain in orders and are separated categorically. Exclusion should
happen only in analytics where the business definition requires it; do
not remove them from ingestion globally.

## 9. Dashboard and analytics UI

### Item Performance

Previously implemented Tier 3 changes: - Lowest Selling Items changed
from chart to table. - Columns: S.No, Dish Name, Dine In, Delivery,
Takeaway. - No horizontal scrolling desired. - Background: `#f5f4fc`.

### Top Selling Items

Previously implemented: - Shared `TopSellingItemsChart` for `/dashboard`
and `/dashboard/sales`. - Dine In, Takeaway, Delivery tabs. - Sales
Analytics tabs switch the mode and display top items for that mode. -
Desired chart style is the horizontal bar chart used in Sales Analytics.

Previously recorded files changed: - `item-performance.ts` -
`item-performance-section.tsx` - `top-selling-items-chart.tsx` -
`sales.ts`

Verify actual paths/current implementation before editing.

### KPI change checklist

Before changing a KPI, document: 1. Business definition. 2.
Included/excluded order statuses. 3. Complimentary, cancelled, and
refunded treatment. 4. Day Special inclusion. 5. Date boundaries. 6.
Service-mode rules. 7. Reconciliation query and expected dashboard
total.

Never infer KPI logic from its label alone.

## 10. Dec 25 worker exit-code issue and deployment audit

### Scheduled run on Dec 25, 2026 at 11 PM IST

Recorded: - Dec 24: received 503, created 503, updated 0. - Dec 25:
received 530, created 280, updated 250. - Historical recovery: - Nov 1:
received 620, created 0, updated 620. - Nov 2: received 544, created 0,
updated 544. - Nov 3: received 409, created 0, updated 409. - Inventory:
57 purchases and 94 consumption records. - Pending historical recovery:
Nov 4--Dec 23. - Run outcome: `recovery_required`. - Worker exit code:
1.

Earlier worker logic returned sales exit code 2 when historical recovery
remained. The CLI treated that as a failure even if daily primary dates
and inventory succeeded.

### Git fix

Commit: `b5d48bc8d3d88ef4eb2c446c495b45ae308e8472`

Subject: `fix: separate daily sync status from sales recovery backlog`

Intended behaviour: - If yesterday/today primary sales dates succeed and
inventory succeeds, older recovery backlog alone should not fail the
daily worker. - If a primary date is pending or inventory fails, the
worker should still fail. - Recovery backlog remains visible and is not
discarded.

### Deployment verification as of Dec 26, 2026

VPS Git checkout: - Branch: `main`. - HEAD:
`b5d48bc8d3d88ef4eb2c446c495b45ae308e8472`. - Commit date:
`2026-12-25 23:26:57 +0530`. - Subject: the exit-code separation fix.

VPS-local changes that must be preserved: - Modified
`compose.prod.yaml`. - Modified `compose.sync.yaml`. - Untracked
`compose.sync.yaml.bak-before-egress`.

Worker image: - Tag: `gulmohar-petpooja-sync:2026-11-27-b72ca8e`. -
Image ID:
`sha256:7c98b7bbdfe90bf75e33b5ebe667f89830c180a1a970d46edcd30d281080d9a2`. -
Created: `2026-12-25T18:10:51.43352806Z` (23:40:51 IST). - Labels only
showed Docker Compose metadata; no Git revision label.

Image history showed recent COPY layers, but did not identify the source
Git commit.

A check inside the image showed `src/lib/petpooja/daily-sync.ts` still
returns exit code 2 when recovery is pending:

``` ts
const exitCode = options.signal.aborted ? 130 : needsRecovery ? 2 : 0;
```

This alone does **not** prove the CLI fix is missing: the change may be
in the wrapper that interprets this return code.

**Open verification:** the VPS Git checkout is at `b5d48bc`, but the
worker image's exact source commit and inclusion of the CLI exit-code
fix were not conclusively established. Compare the relevant CLI wrapper
source inside the image with the VPS checkout before deciding whether
rebuild is necessary. Do not rebuild/redeploy or run a production sync
as a test without approval.

## 11. Repository state and Git safety

Previously recorded local repo:
`D:/Dhanil/Git Repositeries/gulmohar-analytic-dashboard`

Local state previously recorded: - Branch `main`, HEAD `b5d48bc`. -
Tracked working tree clean. - Untracked items: -
`docs/PETPOOJA_SYNC_DATABASE_STRUCTURE.md` - `docs/json-data/` -
`gulmohar_analytics_backup_20261225.dump` -
`manual_stock_backup_20261225.csv`

These files may contain sensitive/operational data. Inspect before
committing or sharing.

VPS state verified Dec 26: - `main` at
`b5d48bc8d3d88ef4eb2c446c495b45ae308e8472`. - `main...origin/main`. -
Preserve the VPS-local Compose modifications and backup file.

### Git rules

Before development/deployment: 1. Inspect branch and exact HEAD. 2.
Inspect `git status -sb`. 3. Inspect recent commits and remote
relationship. 4. Review diffs, especially production-local Compose
changes. 5. Never reset, clean, stash, overwrite, or discard local
production changes without explicit approval. 6. Do not commit/push
unless explicitly requested. 7. Do not assume local and VPS Compose
files are identical.

## 12. Tests and quality checks

Historical test results: - Day Special tests: 4/4 passed. - Full suite:
76/95 passed; 19 failures were described as pre-existing harness issues
at that time. - `npx tsc --noEmit`: passed. - `npm run build`: passed.

Previously identified test files: -
`tests/petpooja-daily-sync.test.ts` -
`tests/petpooja-normalizer.test.ts` -
`tests/petpooja-ingestion.test.ts` - `tests/petpooja-inventory.test.ts`

Audit gap identified: - Add a dedicated mixed-date response test
asserting that each order is stored under its actual `Order.order_date`
and duplicate orders are not created.

Rerun relevant tests on the exact commit before relying on historical
results.

## 13. Production safety and collaboration rules

-   Start with read-only inspection.
-   Work one command at a time; wait for output before giving the next
    command.
-   Explain what a command does before asking the user to run it.
-   Never expose secrets or paste `.env` values.
-   Never run destructive SQL or reset/delete sync state without
    explicit approval.
-   Never truncate/delete sales, purchase, consumption, or mapping data
    without approval.
-   Do not casually run `docker compose down` or `--remove-orphans`. App
    and worker use separate Compose configurations; an orphan warning is
    expected.
-   Preserve production-local Compose changes and backups.
-   Do not rebuild, pull, restart, or deploy without approval.
-   Do not commit/push unless requested.
-   Use isolated state directories for manual backfills where supported.
-   Back up state and database before risky maintenance.
-   Verify backfills with database queries; API success alone does not
    prove correct persistence.
-   Separate API retrieval, ingestion, mapping coverage, and worker exit
    status in diagnosis.

For code work: - Act as senior software architect/full-stack
engineer/reviewer. - Require a repository audit before recommending
changes. - Give one Codex prompt at a time. - Understand architecture,
components, APIs, DB, and dependencies before proposing implementation.

## 14. Future read-only audit checklist

### Repository

-   [ ] Branch and HEAD.
-   [ ] `git status -sb`.
-   [ ] Local modifications/untracked files.
-   [ ] Relevant commit diff.
-   [ ] Current Dockerfiles and Compose files.

### Runtime

-   [ ] Running containers and image IDs.
-   [ ] Image creation time/labels.
-   [ ] Compose-resolved image tag (without exposing secrets).
-   [ ] Systemd timer/service status.
-   [ ] Recent worker logs, with secrets/customer data redacted.

### Sync state

-   [ ] Sales `state.json` and pending dates.
-   [ ] Inventory checkpoint separately.
-   [ ] Last successful primary sales dates.
-   [ ] Historical recovery backlog.
-   [ ] No state mutation during audit.

### Data

-   [ ] Counts by actual order date.
-   [ ] Duplicate check by outlet and Petpooja order ID.
-   [ ] Order status distribution.
-   [ ] Purchase/consumption date ranges.
-   [ ] Unmapped items and examples with sensitive data removed.

### Verification

-   [ ] Requested API date versus actual order dates understood.
-   [ ] Pagination completed.
-   [ ] Upsert/idempotency confirmed.
-   [ ] Failed records separated from unmapped items.
-   [ ] Dashboard totals reconciled against source queries.

## 15. Useful read-only commands

Check repository:

``` bash
cd /opt/apps/gulmohar-analytics
git log -1 --format='Commit: %H%nDate: %ci%nSubject: %s'
git status -sb
```

List containers:

``` bash
sudo docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'
```

Inspect image metadata:

``` bash
sudo docker image inspect gulmohar-petpooja-sync:2026-11-27-b72ca8e \
  --format 'Image ID: {{.Id}} | Created: {{.Created}}'
```

Check timer:

``` bash
sudo systemctl status gulmohar-petpooja-sync.timer --no-pager
sudo systemctl list-timers --all | grep gulmohar-petpooja-sync
```

Read recent worker logs:

``` bash
sudo journalctl -u gulmohar-petpooja-sync.service -n 200 --no-pager
```

Review logs for secrets, tokens, customer details, and other sensitive
values before sharing.

## 16. Open items known at consolidation time

1.  Verify whether the worker image contains the `b5d48bc` CLI exit-code
    fix. Compare the relevant CLI source inside the image with the VPS
    checkout.
2.  After verification and approval, observe whether daily primary sync
    success is reported independently of older recovery backlog.
3.  Review remaining historical recovery dates. The Dec 25 run had Nov
    4--Dec 23 pending. Do not clear/reset them without an approved
    recovery plan.
4.  Investigate unmapped item counts from the Dec 18--21 sales backfill
    separately from ingestion failures.
5.  Add mixed-calendar-date normalizer/ingestion regression coverage.
6.  Reconcile Dashboard and Sales Analytics top-selling results using
    identical date range, outlet, order-status rules, and service-mode
    definitions.
7.  Confirm the Estimated Contribution formula and current
    implementation before changing it.
8.  Document why VPS Compose files differ from Git before any
    deployment.

## 17. Source-of-truth hierarchy

When continuing project work, use: 1. Current repository code/schema for
implementation facts. 2. Current production Compose/systemd/runtime for
deployment facts. 3. Current database queries for persisted data. 4.
Petpooja's current official documentation/support confirmation for API
behaviour. 5. This handbook and prior notes as historical context and an
audit guide.

Past counts, test results, image tags, and deployment observations must
be rechecked before being treated as current.

------------------------------------------------------------------------

**End of handbook.**
