# Gulmohar Insights --- Project Pending Tasks

**Last updated:** 15 December 2026\
**Known production baseline:** `af25853`

Update this file whenever tasks are completed, discovered, deferred, or
reprioritized. Verify current repository and production state before
acting.

## Priority 1 --- Verify recently deployed caching

### 1.1 Organization-safe cache keys

-   [ ] Inspect `src/app/dashboard/analytics/page.tsx`.
-   [ ] Inspect `src/app/dashboard/sales/page.tsx`.
-   [ ] Confirm organization ID is valid in cache keys.
-   [ ] Resolve the earlier observed `scope.organizationId ?? "default"`
    fallback.
-   [ ] If organization scope is missing, bypass caching or handle
    explicitly; never risk cross-organization cache reuse.

### 1.2 Petpooja sales-sync invalidation

-   [ ] Locate the actual Petpooja sales synchronization route/service.
-   [ ] Identify where sales records are inserted or updated.
-   [ ] Confirm Sales Analytics cache is invalidated after successful
    sync.
-   [ ] Add targeted invalidation only if missing.
-   [ ] Test sync and cache refresh.

### 1.3 Mutation invalidation coverage

-   [ ] Inspect actual menu-cost create/update/delete paths.
-   [ ] Confirm correct Analytics and Sales cache domains are
    invalidated.
-   [ ] Review other mutations that affect sales or analytics.
-   [ ] Avoid speculative hooks; use actual data dependencies.

### 1.4 Production functional tests

-   [ ] Open Analytics for a date range and wait for initial load.
-   [ ] Navigate away and return to the same range; verify cache reuse.
-   [ ] Change date range; verify new data is fetched.
-   [ ] Repeat for Sales Analytics.
-   [ ] Create/update a purchase and verify Analytics refresh.
-   [ ] Create/update an operating expense and verify Analytics refresh.
-   [ ] Add wastage and verify Analytics refresh.
-   [ ] Save mapping/menu-cost changes and verify relevant views
    refresh.
-   [ ] Confirm stale values do not remain after mutations.

## Priority 2 --- Client review

-   [ ] Client reviews production dashboard.
-   [ ] Client tests Admin and Staff experiences.
-   [ ] Client explores dashboard pages.
-   [ ] Client enters purchase and consumption data manually.
-   [ ] Client reviews Analytics KPI calculations via View Details.
-   [ ] Client reviews Mapping and Petpooja/menu-master mismatches.
-   [ ] Collect and categorize issues, concerns, and suggestions.
-   [ ] Rotate temporary review passwords after the review.

Production URL: https://gulmohar.macific.com/

## Priority 3 --- Next-phase functionality

### Petpooja purchase and consumption automation

-   [ ] Define expected purchase and consumption data flow from
    Petpooja.
-   [ ] Confirm API endpoints, pagination, authentication, and date
    filters.
-   [ ] Define idempotency and duplicate handling.
-   [ ] Define reconciliation and error reporting.
-   [ ] Plan sync scheduling and manual re-sync behaviour.
-   [ ] Define coexistence of automated and manually entered records.
-   [ ] Obtain client approval for expected behaviour before
    implementation.

### Petpooja API/menu-master mismatch handling

-   [ ] Continue developing a reusable mismatch-resolution approach.
-   [ ] Review real mismatch cases from Mapping.
-   [ ] Confirm mapping changes persist correctly.
-   [ ] Confirm mapping changes affect relevant analytics and sales
    views.
-   [ ] Track unresolved and recurring mismatch patterns.

## Priority 4 --- Performance and infrastructure

-   [ ] Monitor page response times under realistic usage.
-   [ ] Monitor PostgreSQL connection-pool pressure.
-   [ ] Review query duration and concurrency as data grows.
-   [ ] Measure VPS CPU, RAM, and database resource utilization.
-   [ ] Upgrade VPS resources when measurements justify it.
-   [ ] Reassess process-local cache if multiple app instances are
    introduced; consider shared caching only if architecture requires
    it.
-   [ ] Avoid infrastructure upgrades based only on anecdotal slowness.

## Completed in the 15 December 2026 deployment

-   [x] Date-range-aware in-memory cache for Analytics and Sales.
-   [x] Five-minute fresh cache period.
-   [x] Thirty-minute cache garbage-collection lifetime.
-   [x] Stale-while-revalidate.
-   [x] In-flight request deduplication.
-   [x] Expired-entry pruning.
-   [x] Invalidation hooks for reported mapping, menu-cost creation,
    purchase, operating-expense, and wastage mutations.
-   [x] Five cache unit tests passed.
-   [x] TypeScript check passed.
-   [x] Production build passed.
-   [x] Dashboard loading skeletons added to listed routes.
-   [x] Wastage Register table layout update accepted.
-   [x] Commit `af25853` pushed to `dev` and `main`.
-   [x] Production app container rebuilt and restarted.
-   [x] Login endpoint returned HTTP 200.
-   [x] Startup logs showed Next.js ready.
-   [x] PostgreSQL was not restarted.

## Update instructions

-   Mark `[x]` only after evidence confirms completion.
-   Add completion date and commit ID for implemented changes.
-   Record blockers and dependencies.
-   Move new work into the correct priority.
-   Remove obsolete tasks only after confirming they are no longer
    relevant.
-   Keep secrets and passwords out of this file.
