# Gulmohar Insights --- Chat Handover (15 December 2026)

**Latest deployed commit:** `af25853`\
**Production URL:** https://gulmohar.macific.com/

## 1. Work completed

### Date-range-aware caching

Created: - `src/lib/cache/analytics-cache.ts` -
`tests/analytics-cache.test.ts`

Integrated into: - `src/app/dashboard/analytics/page.tsx` -
`src/app/dashboard/sales/page.tsx`

Reported features: - Cache key dimensions: domain, organization, outlet,
date range, optional extra value. - Five-minute fresh period. -
Thirty-minute garbage-collection lifetime. - Stale-while-revalidate. -
In-flight request deduplication. - Expired-entry pruning. - Targeted
invalidation.

### Mutation invalidation

Modified: - `src/app/api/dashboard/mapping/route.ts` -
`src/app/api/dashboard/menu-cost/route.ts` -
`src/app/api/dashboard/operating-expenses/route.ts` -
`src/app/api/dashboard/purchases-consumption/route.ts` -
`src/app/api/dashboard/wastage/route.ts`

Reported invalidation: \| Mutation \| Invalidated cache \| \|---\|---\|
\| Mapping save \| Analytics and Sales \| \| Menu-cost creation \|
Analytics and Sales \| \| Purchase create/update/delete \| Analytics \|
\| Operating-expense create/update/delete \| Analytics \| \| Wastage
creation \| Analytics \|

Petpooja sales synchronization invalidation was not confirmed.

### Tests and validation

Reported successful: - `npx tsx --test tests/analytics-cache.test.ts`
--- 5/5 passed. - `npx tsc --noEmit` --- passed. - `npm run build` ---
passed.

Five cache tests cover fresh hits, stale-while-revalidate, expiry,
concurrent request deduplication, and targeted invalidation/isolation.

### Loading skeletons

Added `src/components/layout/dashboard-loading-skeleton.tsx` with
`analytics`, `cards`, and `table` variants.

Route loading states added for Activity Logs, Analytics, Breakage,
Mapping, Master Data, Menu Cost, Operating Expenses, Profit & Loss,
Profitability, Purchases & Consumption, Sales, Users, and Wastage.

### Wastage table

Updated `src/components/dashboard/wastage-records-table.tsx` to align
with the shared Card-based layout. User reviewed and accepted the
result.

## 2. Git operations

Commit on `dev`:

``` text
af25853 feat: add date-range caching and mutation invalidation
```

Completed: - Pushed `dev`. - Switched to `main`. - Fast-forward merged
`dev`. - Pushed `main`.

GitHub `main` advanced from `4b6dd24` to `af25853`.

Only intended files were staged for the cache commit. Unrelated audit
documents, spreadsheets, schema snapshots, and scripts were deliberately
left unstaged.

## 3. Production deployment

VPS directory: `/opt/apps/gulmohar-analytics`

Commands completed:

``` bash
git pull --ff-only origin main
sudo docker compose -f compose.prod.yaml build --no-cache gulmohar-analytics
sudo docker compose -f compose.prod.yaml up -d --no-deps gulmohar-analytics
```

Results: - Pull fast-forwarded to `af25853`. - Docker build succeeded in
approximately 226 seconds. - Only `gulmohar-analytics` was recreated. -
PostgreSQL was not restarted. - Container was running. - Port mapping:
`127.0.0.1:8100 -> 3000/tcp`.

Login check:

``` bash
curl -s -o /dev/null -w "Login HTTP: %{http_code}\n" http://127.0.0.1:8100/login
```

Result: `Login HTTP: 200`.

Startup logs:

``` text
▲ Next.js 16.3.4
- Local:         http://localhost:3000
- Network:       http://0.0.0.0:3000
✓ Ready in 0ms
✓ Running next.config took 1.9ms
```

No startup errors were observed.

**Deployment: successful.**

## 4. Client review message

A client-facing review message was prepared for
`https://gulmohar.macific.com/`.

It asks the client to: - Review Admin and Staff experiences. - Explore
dashboard pages. - Enter purchases and consumption manually for now. -
Review Analytics KPI calculations using View Details. - Check Mapping
and Petpooja/menu-master mismatches. - Record issues, concerns, and
suggestions.

It explains that automated purchase and consumption retrieval from
Petpooja is planned for a later phase, and that server capacity may need
upgrading as data volume and concurrent activity grow.

Credentials were included in the original message but are intentionally
excluded here. Rotate temporary review passwords after client review.

## 5. Outstanding checks

### Priority 1 --- Organization-safe cache keys

An earlier diff showed:

``` ts
organizationId: scope.organizationId ?? "default"
```

Inspect the current Analytics and Sales pages. Ensure a shared fallback
cannot cause cross-organization cache reuse. If organization scope is
missing, safely bypass caching or handle explicitly.

### Priority 2 --- Petpooja sales-sync invalidation

Locate the actual Petpooja sales sync route/service. Confirm Sales
Analytics cache is invalidated after successful insert/update. Add a
targeted hook only if missing.

### Priority 3 --- Mutation coverage

Inspect actual menu-cost update/delete paths and other mutations
affecting Analytics/Sales. Confirm correct cache invalidation. Do not
add speculative hooks.

### Priority 4 --- Production functional tests

1.  Open Analytics for a date range.
2.  Navigate away and return to the same range; verify cache reuse.
3.  Change date range; verify fresh data.
4.  Repeat for Sales Analytics.
5.  Create/update a purchase and verify Analytics refreshes.
6.  Create/update an operating expense and verify Analytics refreshes.
7.  Add wastage and verify Analytics refreshes.
8.  Save a mapping or menu-cost change and verify relevant views
    refresh.

HTTP 200 and startup logs prove basic availability, not cache
correctness.

### Priority 5 --- Client feedback

Await review feedback and record bugs, KPI concerns, mismatches, and
next-phase requirements.

## 6. Starting point for next chat

First confirm current Git state:

``` bash
git status --short --branch
git log -1 --oneline
```

Then inspect: - `src/lib/cache/analytics-cache.ts` -
`src/app/dashboard/analytics/page.tsx` -
`src/app/dashboard/sales/page.tsx` - Petpooja sales sync route/service -
Relevant mutation routes

Do not repeat deployment. Commit `af25853` is already deployed.

## 7. Instructions for next assistant

-   Continue from this handover; do not repeat completed work.
-   Give one Codex prompt at a time.
-   Give one terminal command or small logical group at a time and wait
    for output.
-   Preserve unrelated untracked files.
-   Never blindly use `git add .`.
-   Do not restart PostgreSQL for an app-only deployment.
-   Preserve production `.env` and VPS-specific Compose changes.
-   Avoid repeating audits unless a new change requires one.
-   Clearly distinguish verified facts from assumptions.
