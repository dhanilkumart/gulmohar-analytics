# Gulmohar Insights --- Project Master Handover

**Last updated:** 15 December 2026\
**Latest known production commit:** `af25853`\
**Production:** https://gulmohar.macific.com/\
**Repository:** https://github.com/dhanilkumart/gulmohar-analytics.git

## 1. Project overview

Gulmohar Insights is a restaurant analytics and operations dashboard
integrated with Petpooja. It covers sales, purchases, consumption, menu
costing, operating expenses, wastage, breakage, menu mapping, and
business analytics.

Known technology: Next.js/React, Prisma, PostgreSQL, Docker Compose, and
Petpooja API integration. Verify exact versions and architecture from
the current repository before changing anything.

## 2. Environments

  -------------------------------------------------------------------------------------------------
  Item                                Value
  ----------------------------------- -------------------------------------------------------------
  Git repository                      `https://github.com/dhanilkumart/gulmohar-analytics.git`

  Local Windows repository            `D:\\Dhanil\\Git Repositeries\\gulmohar-analytic-dashboard`

  VPS directory                       `/opt/apps/gulmohar-analytics`

  Production Compose file             `compose.prod.yaml`

  App container/service               `gulmohar-analytics`

  Host/container ports                `127.0.0.1:8100` → `3000`

  Shared database container           `shared-postgres`

  Production URL                      `https://gulmohar.macific.com/`
  -------------------------------------------------------------------------------------------------

### Deployment safeguards

-   Deploy only the application container for application-only changes.
-   Avoid restarting `shared-postgres`.
-   Preserve VPS-specific Compose changes and production `.env`.
-   Never overwrite production environment configuration.
-   Do not paste secrets into chat.
-   Check database migration impact before running migrations.

## 3. Git workflow

Agreed workflow: 1. Develop on `dev`. 2. Test and validate. 3. Stage
only intended files; do not blindly use `git add .`. 4. Commit and push
`dev`. 5. Switch to `main`. 6. Fast-forward merge `dev` into `main`. 7.
Push `main`. 8. Pull `main` on VPS, build the app image, and recreate
only the app service.

The user prefers one command or one small logical command group at a
time. Wait for terminal output before continuing.

### Standard VPS deployment

``` bash
cd /opt/apps/gulmohar-analytics
git pull --ff-only origin main
sudo docker compose -f compose.prod.yaml build --no-cache gulmohar-analytics
sudo docker compose -f compose.prod.yaml up -d --no-deps gulmohar-analytics
```

Useful checks:

``` bash
curl -s -o /dev/null -w "Login HTTP: %{http_code}\n" http://127.0.0.1:8100/login
sudo docker compose -f compose.prod.yaml ps
sudo docker logs --since 5m gulmohar-analytics 2>&1 | tail -100
```

Do not repeat a full deployment audit unnecessarily.

## 4. Agreed business logic

### Food cost and contribution

The agreed client definition is:

`Contribution = Sales - Variable Cost (Material Cost)`

-   Food cost means dish material cost from menu costing data.
-   Do not treat food cost as operating expenses.
-   Complimentary and cancelled orders are included in
    material-consumption calculations because ingredients may have been
    consumed.
-   Contribution is not net profit.
-   Labour, rent, and other operating expenses must also be considered
    to calculate profit.

Analytics KPI cards have a **View Details** action explaining their
calculations. Preserve the agreed definitions unless the client
explicitly changes them.

## 5. Petpooja and mapping context

-   Petpooja API integration and sales ingestion are part of the
    project.
-   Mismatches have occurred between Petpooja API item
    identifiers/shortcodes and the internal menu master.
-   A dedicated Mapping page was developed to identify and resolve
    mismatches.
-   A more general mismatch-handling solution was being developed.
-   Automatic purchase and consumption retrieval from Petpooja is
    planned for a later phase. The current review version uses manual
    purchase and consumption entry.

When changing sync or mapping logic: - Inspect actual API responses and
current mapping implementation. - Check links between sales records,
products, shortcodes, and canonical dishes. - Verify cache invalidation
after successful mutations and syncs. - Do not assume every Petpooja
mutation path is covered.

## 6. Performance and caching context

As of `af25853`: - Date-range-aware in-memory caching was added for
Analytics and Sales Analytics. - Cache keys include domain,
organization, outlet, date range, and optional extra value. - Fresh
period: 5 minutes. - Garbage-collection lifetime: 30 minutes. -
Stale-while-revalidate and in-flight request deduplication were
implemented. - Expired-entry cleanup was implemented. - Invalidation was
wired into selected mapping, menu-cost, purchase, operating-expense, and
wastage mutation routes. - Cache is process-local and resets when the
app process/container restarts; it is not a distributed cache.

Outstanding verification: - Ensure cache keys cannot collide across
organizations if organization scope is absent. - An earlier diff showed
`scope.organizationId ?? "default"`; inspect current code and safely
bypass caching or explicitly handle missing organization IDs. - Confirm
Petpooja sales synchronization invalidates Sales Analytics cache after
inserting/updating sales. - Confirm menu-cost update/delete paths
invalidate the correct domains. - Test cache hits and invalidation in
production.

A Prisma client reuse / connection-pool mitigation was previously
committed as `1c75fbc`. Analytics and Sales data fetching were
reorganized into stages to reduce simultaneous database pressure.

## 7. UX and loading states

As of `af25853`: - Shared component:
`src/components/layout/dashboard-loading-skeleton.tsx`. - Variants:
`analytics`, `cards`, `table`. - Loading states added for Analytics,
Sales, Profit & Loss, Profitability, Purchases & Consumption, Operating
Expenses, Wastage, Breakage, Mapping, Master Data, Menu Cost, Users, and
Activity Logs. - Wastage Register table was aligned with the shared
Card-based layout. User reviewed and accepted it.

## 8. User collaboration preferences

-   Keep responses concise and humanized.
-   Give one terminal command at a time and wait for output.
-   For Codex, provide one comprehensive prompt for related work, then
    wait for the result.
-   Avoid unnecessary audits and repeated work.
-   Preserve unrelated untracked audit documents, spreadsheets, schema
    snapshots, and scripts.
-   Inspect `git status` before staging and stage explicit paths.
-   Explain risks before destructive actions.
-   Never ask the user to paste secrets.

## 9. Current baseline

At the 15 December 2026 handover: - Latest known production commit:
`af25853`. - Cache implementation and tests committed. - Loading
skeletons and Wastage table update included. - Production app container
rebuilt and restarted successfully. - Login endpoint returned HTTP
200. - Startup logs showed Next.js 16.3.4 ready. - Functional cache
behaviour was not yet confirmed.

Always verify current Git status, latest remote commit, and production
state before assuming this baseline remains current.

## 10. Update protocol

After major changes, update: 1. This master handover with durable
architecture, business rules, deployment changes, and decisions. 2.
`PROJECT_PENDING_TASKS.md` to close completed work and add new tasks. 3.
A dated `CHAT_HANDOVER_YYYY-MM-DD.md` with the specific chat's actions,
commands, commit IDs, deployment results, and next steps.

Never put passwords, API tokens, private keys, or other secrets in these
documents.
