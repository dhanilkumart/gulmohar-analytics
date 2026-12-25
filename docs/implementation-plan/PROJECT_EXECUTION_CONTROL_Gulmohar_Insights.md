# Gulmohar Insights — Project Execution Control

> **Purpose:** Single source of truth for architecture decisions, implementation roadmap, active work, verification and handoff between ChatGPT and Codex.
>
> **Operating rule:** Do not replace this plan when new findings appear. Update it, preserve the original roadmap, record deviations, and return to the approved sequence.

**Last updated:** 2026-12-23  
**Project:** Gulmohar Insights  
**Repository:** `git@github.com:dhanilkumart/gulmohar-analytics.git`  
**Last audited branch/commit:** `main` / `af25853` (historical; verify before work)  
**Current phase:** Phase 6 complete (`PERF-002` DONE); Follow-up verification (`REG-001`, `REG-002`, `REG-003` DONE)  
**Current active task:** None — All roadmap verification tasks complete (`INFRA-001` DEFERRED)

---

# 1. Project objective

Make Gulmohar Insights a fast, reliable, maintainable analytics application for real-world use.

The application consumes data already stored in PostgreSQL, including sales orders/items, menu master/products/material costs, purchase and consumption entries, wastage, breakage, operating expenses and other operational records. It processes this data and presents KPIs, charts, tables, trends, comparisons and reports.

The work should:
- Improve actual user-perceived and measured performance.
- Ensure each role loads only the modules and data it needs.
- Use efficient database queries and reusable business logic.
- Render important content progressively without exhausting the Prisma connection pool.
- Preserve existing business formulas and data semantics.
- Avoid unnecessary database schema changes and infrastructure.
- Measure before and after meaningful changes.
- Investigate VPS/server resources only after application-level performance has been addressed.

**Out of scope for this workstream:** A separate deep audit of Petpooja ingestion/webhook security and worker mechanics. For application-performance work, assume data has been inserted into PostgreSQL. Cache freshness at the application boundary may still be considered.

# 2. Working agreements

## 2.1 ChatGPT ↔ user ↔ Codex workflow

1. ChatGPT explains the problem, impact, proposed approach and scope before implementation.
2. ChatGPT gives **one Codex prompt at a time**.
3. User sends that prompt to Codex and returns the complete response.
4. ChatGPT reviews the response against this control document and the task's acceptance criteria.
5. If Codex discovers something unexpected, record it as a finding or new task. Do not silently abandon the current roadmap.
6. If more investigation or implementation is needed, ChatGPT gives the next single prompt.
7. A task is marked complete only after the acceptance criteria and verification evidence are reviewed.
8. At the end of each task, Codex must update this file's task status, evidence, decisions, deviations and next action. ChatGPT reviews that update.
9. At the start of a new chat, upload this file. It is the continuity handoff.

## 2.2 Codex safety and repository rules

- Work on `dev` for development unless the user explicitly approves another branch.
- Review current Git branch, commit and status before work.
- Preserve all pre-existing modified and untracked files.
- Never use `git add .`, `git clean`, `git reset --hard`, or destructive cleanup.
- Do not overwrite user work or audit artifacts.
- Do not change production database schema/data unless separately approved.
- No production deployment or service restart without explicit approval.
- Do not expose `.env`, credentials, cookies, tokens or customer-sensitive data.
- Do not mark a task complete based only on a successful build if its behavior-specific acceptance criteria remain untested.
- Keep changes narrowly scoped to the approved task. Do not bundle unrelated cleanup/refactors.

## 2.3 Task status definitions

- **NOT STARTED** — not yet investigated or implemented.
- **READY** — dependencies and scope are clear; may be started after approval.
- **IN PROGRESS** — currently being worked on.
- **BLOCKED** — cannot proceed; blocker and owner must be recorded.
- **NEEDS REVIEW** — Codex reports completion; ChatGPT/user review and evidence are pending.
- **DONE** — acceptance criteria passed and evidence reviewed.
- **DEFERRED** — intentionally postponed with a recorded reason.
- **DROPPED** — explicitly cancelled with a recorded reason; never silently removed.

A task with discovered sub-tasks remains open until all required sub-tasks are resolved or explicitly deferred.

---

# 3. Approved architecture and product decisions

These are the current working decisions. Change them only through the decision log.

| ID | Decision | Current position |
|---|---|---|
| DEC-001 | Application architecture | Retain Next.js App Router, React, TypeScript, Prisma and PostgreSQL. No major rewrite without evidence. |
| DEC-002 | Role-aware execution | Permissions govern server access and module execution, not only sidebar visibility. |
| DEC-003 | STAFF experience | STAFF should load only permitted operational modules/data; no Analytics, Sales, Profitability or P&L work unless explicitly required by a permitted feature. |
| DEC-004 | ADMIN experience | ADMIN may access all authorized modules, but login should load only the landing page's required data. Other modules should load on navigation or deliberate, justified prefetch. |
| DEC-005 | Database | Prefer optimization without schema changes. Any proposed schema change needs a separate justification and approval. |
| DEC-006 | Analytics rendering | Investigate progressive Server Component rendering with Suspense and controlled database concurrency. Do not simply launch all seven functions concurrently. |
| DEC-007 | Database work | Use PostgreSQL for appropriate filtering/grouping/aggregation; use server-side TypeScript for business orchestration/formulas where appropriate. Decide per workload. |
| DEC-008 | Caching | Keep the existing cache initially. Verify keys, scope, invalidation and process boundaries before changing the design. Do not introduce Redis without evidence. |
| DEC-009 | Performance validation | Establish a baseline and compare after implementation. Do not invent timings. |
| DEC-010 | Infrastructure audit | Audit VPS/server only if application-level optimization and measurement indicate infrastructure may be the remaining bottleneck. |

## 3.1 Role execution audit — completed findings

Latest role-based audit reported:
- ADMIN → `/dashboard/analytics`; executes the seven Analytics functions.
- OPERATION_MANAGER → `/dashboard/purchases-consumption`; fetches operational data only.
- STAFF → `/dashboard/purchases-consumption`; fetches operational data only.
- Legacy MANAGER → `/dashboard/wastage`.
- Legacy OPERATOR → `/operator/entry`.
- Dashboard layout reportedly renders `AppShell` without global Analytics/Sales/P&L queries.
- Sidebar filters links by permission and hidden metadata.
- STAFF reportedly does not execute Analytics/Sales/Profitability/P&L calculations, download ECharts/Recharts for Analytics, or prefetch unauthorized sidebar routes.

These are findings from the audit at `af25853`; verify source code again when a task touches these areas.

## 3.2 Dashboard naming and routing requirement — approved backlog

The user wants:
- Existing Analytics dashboard to become the primary **Dashboard** at `/dashboard`.
- ADMIN default landing to become `/dashboard`.
- The current Executive Dashboard functionality to be preserved and moved to `/dashboard/executive`.
- Executive Dashboard must **not** appear in the sidebar; user will access it directly by URL.
- Analytics should be titled **Dashboard** where appropriate.
- `/dashboard/analytics` should be handled as a legacy route/redirect to `/dashboard`, subject to route inspection.
- Keep other role landing routes unchanged unless separately approved.
- Update route metadata, permissions, login redirects, middleware/proxy if applicable, breadcrumbs, links and tests consistently.
- Verify direct access authorization for `/dashboard/executive`.

Historical test:
```ts
assert.equal(getDashboardRouteMeta("/dashboard").title, "Executive Dashboard")
```

Desired:
```ts
assert.equal(getDashboardRouteMeta("/dashboard").title, "Dashboard")
```

Candidate Executive Dashboard URL: `/dashboard/executive` (verify route conflicts before implementation).

This routing work is approved for the roadmap but should be scheduled as a separate task from the Analytics performance refactor unless a dependency makes combining them safer.

---

# 4. Master roadmap

Do not delete roadmap items when priorities change. Update status and record why.

## Phase 0 — Audits and architecture understanding

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| AUD-001 | High-level application architecture and performance audit | DONE | — | Audit report reviewed; commit `af25853` was audit baseline. |
| AUD-002 | Role-based application execution audit | DONE | AUD-001 | Role matrix and shared layout findings reviewed. |
| AUD-003 | Analytics performance deep-dive | DONE — NEEDS IMPLEMENTATION REVIEW | AUD-001 | Seven-function flow, three stages, blocking render, independent-function finding and proposed progressive architecture reported. |
| AUD-004 | Petpooja ingestion/security deep audit | DEFERRED — separate workstream | — | Explicitly outside current application-performance sequence. |

## Phase 1 — Establish baseline and target design

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| PERF-001 | Establish Analytics performance baseline and per-function timings | DONE | AUD-003 | Measured in `docs/implementation-plan/ANALYTICS_PERFORMANCE_BASELINE.md` (Stage 1: 5,902.80ms, Stage 2: 87.95ms, Stage 3: 92.77ms, Total: 6,083.52ms; cumulative medians: 7,128.32ms; warm cache lookup: 0.06ms; limitations: per-SQL timings/counts and browser TTFB/hydration not measured). |
| ARCH-001 | Approve Analytics progressive-rendering and concurrency design | DONE | PERF-001 | Approved `docs/implementation-plan/ANALYTICS_RENDERING_ARCHITECTURE.md` (4-section `<Suspense>` + hybrid cache keys + bounded scheduling). |

## Phase 2 — Analytics implementation

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| ANA-001 | Implement progressive Analytics Server Component rendering | DONE | ARCH-001 | 4-section `<Suspense>` + `AnalyticsSectionBoundary` + 3 hybrid cache keys implemented in `src/app/dashboard/analytics/page.tsx`. Follow-up test gaps: no RSC streaming integration test or Error Boundary render test. |
| ANA-002 | Implement controlled analytics query scheduling | DONE | ARCH-001, ANA-001 | Approved **Option A**: `scheduleHeavyAnalytics` (`maxConcurrent=2`) in `src/lib/analytics/query-scheduler.ts` for Tier 1 & Tier 2; lightweight bundle stays outside heavy scheduler (deduplicated via cache). Limitations: bounds top-level heavy functions (not nested Prisma queries), process-local only, external workers not governed. 8/8 tests + `tsc` + `build` pass. |
| ANA-003 | Review and implement appropriate cache boundaries | DONE | ARCH-001, ANA-001 | Verified all web-app mutation paths invalidate `analytics-cache` (`/api/orders/petpooja` confirmed read-only fetch); added failed background refresh test (`tests/analytics-cache.test.ts` 6/6 + `tests/analytics-scheduler.test.ts` 3/3 = 9/9); `tsc` + `build` pass; accepted 5m SWR window for separate `petpooja-sync` worker (no Redis/pub-sub). |
| ANA-004 | Verify Analytics behavior and performance against baseline | DONE | ANA-001–ANA-003 | ChatGPT reviewed and approved benchmark evidence on 2026-12-16. Group B first section `188.35ms`, Tier 1 `3,524.94ms`, Tier 2 `5,020.29ms`, total `5,021.53ms`; HTTP streaming skipped (local server down); accepted test/browser limitations retained. |

## Phase 3 — Sales optimization

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| SALES-001 | Deep-dive Sales query, calculation and rendering flow | DONE | ANA-004 | Sales baseline and bottleneck report (`SALES_PERFORMANCE_AUDIT.md`); approved by ChatGPT on 2026-12-17. |
| SALES-002 | Implement approved Sales optimizations | DONE | SALES-001 | Query reuse (`getSalesInRange` 6x->1x, `getSaleItemsInRange` 3x->1x, `getUnmappedSalesItems` 2x->1x, `getOrderHealth` 2x->1x), `scheduleHeavyAnalytics`, 3 independent `<Suspense>` + `AnalyticsSectionBoundary` sections; 13/13 tests, `tsc`, and `npm run build` passed. |
| SALES-003 | Benchmark Sales | DONE | SALES-002 | Single-iteration local benchmark (`KOZ-001`, `2026-11-01`–`2026-11-30`): cold core `4,902.84 ms`, warm cache `0.07 ms`, comparison `4,926.36 ms`, aggregation stage `28.64 ms`. |

## Phase 4 — Shared architecture and remaining modules

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| SHARED-001 | Identify and consolidate genuinely duplicated analytics/query logic | DONE | ANA-004, SALES-003 | `/dashboard/reports` reuses single `getSaleItemsInRange`; `/dashboard/profitability` uses `getOrSetAnalyticsCache` + `scheduleHeavyAnalytics` with `menuType` key isolation; 14/14 tests, `tsc`, and `npm run build` passed. |
| MODULE-001 | Audit and optimize P&L and Profitability pages | DONE | SHARED-001 | `ProfitabilityPage` wrapped in `<Suspense>` + `AnalyticsSectionBoundary`; `getUnmappedSalesSummary` retained as DB-side `aggregate`; `PlPage` (`~11-16ms`) preserved; 14/14 tests, `tsc`, and `npm run build` passed. |
| MODULE-002 | Audit and optimize Purchases & Consumption | DONE | SHARED-001 | Read-only audit confirmed lightweight month/outlet-scoped queries, no heavy analytics bottleneck, and proper auth + `analytics` cache invalidation. No code changes required. |
| MODULE-003 | Audit and optimize Operating Expenses, Wastage and Breakage | DONE | SHARED-001 | Read-only audit confirmed lightweight outlet/date-scoped queries, `Prisma.Decimal` arithmetic, proper auth, and `analytics` cache invalidation (Breakage intentionally does not invalidate Analytics/P&L). No code changes required. |
| MODULE-004 | Audit and optimize Mapping, Menu Cost and Master Data | DONE | SHARED-001 | Read-only audit confirmed idempotent `reprocessHistoricalSalesItems`, `resolveApplicableDishCost` (`effectiveFrom` desc, `createdAt` desc tie-break), string-based `getCanonicalDishName` (`[D]`/`[T]` only), and `invalidateAnalyticsCache(organizationId)` hooks. No code changes required. |
| MODULE-005 | Audit Users, Activity Logs and Operator Entry | DONE | SHARED-001 | Read-only audit confirmed org/outlet isolation, `prisma.$transaction`, `Prisma.Decimal`, and lightweight queries. No code changes required. |

## Phase 5 — Frontend, navigation and product routing

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| FE-001 | Measure and optimize route-level JavaScript bundles | DONE | ANA-004, SALES-003 | `.next/static/chunks/` measured (largest chunk `1,115.33 KB`, `430.74 KB`, `375.10 KB`); `layout.tsx`/`app-shell.tsx` confirmed free of chart imports; no forced `next/dynamic` wrappers needed. |
| FE-002 | Review chart/table rendering and virtualization opportunities | DONE | FE-001 | `DataTable` (`src/components/dashboard/data-table.tsx`) already uses `useMemo` + `pageSize=8` pagination (`visible = processed.slice(...)`), capping DOM rows at 8; virtualization unnecessary. No code changes required. |
| UX-001 | Verify and remove redundant login `router.refresh()` if confirmed | DONE | Role audit | Removed redundant `router.refresh()` in `src/app/login/page.tsx:42` (`router.push(destination)` already triggers a fresh RSC request with the `HttpOnly` session cookie); `tsc` and `npm run build` passed. |
| ROUTE-001 | Make Analytics the primary Dashboard at `/dashboard` | DONE | Role audit | `src/app/dashboard/page.tsx` renders Analytics Dashboard; ADMIN post-login redirects to `/dashboard`; sidebar/route metadata updated to `Dashboard`. |
| ROUTE-002 | Move Executive Dashboard to `/dashboard/executive` | DONE | ROUTE-001 | Restored Executive Dashboard at `/dashboard/executive`, added route metadata, kept absent from sidebar, verified `admin` access and `operation_manager`/`operator` denial (`route-authorization.test.ts`). |
| ROUTE-003 | Handle legacy `/dashboard/analytics` route | DONE | ROUTE-001 | `src/app/dashboard/analytics/page.tsx` redirects to `/dashboard` preserving `searchParams`; `17/17` tests, `tsc`, and `npm run build` (52/52 static pages) passed. |

## Phase 6 — Cache freshness and end-to-end validation

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| CACHE-001 | Verify complete application cache invalidation/freshness | DONE | ANA-004, SALES-003 | Audited all web-app writers (`mapping`, `menu-cost`, `operating-expenses`, `purchases-consumption`, `wastage`) and consumers (`/dashboard`, `/dashboard/sales`, `/dashboard/profitability`); `17/17` tests passed; `CACHE_INVALIDATION_AUDIT.md` created (`VERIFIED WITH GAPS` due to separate `petpooja-sync` worker boundary for `CACHE-002`). |
| CACHE-002 | Address Petpooja ingestion-to-dashboard cache freshness | DONE | CACHE-001 | Documented 5-min `STALE_TIME_MS` / 30-min `GC_TIME_MS` SWR strategy in `PETPOOJA_CACHE_FRESHNESS_AUDIT.md` as an acceptable bounded freshness window for the daily 23:00 IST `petpooja-sync` batch job; no Redis/schema/VPS changes required; `17/17` tests passed. |
| PERF-002 | End-to-end application performance regression and benchmark | DONE | Phases 2–6 | `FINAL_PERFORMANCE_REGRESSION_REPORT.md` created (`Profitability` cold `2,758.49 ms`, warm `0.01 ms`; `17/17` tests, `tsc`, and `npm run build` passed). `INFRA-001` remains DEFERRED; follow-up verification tasks `REG-001`..`REG-003` registered. |
| REG-001 | Analytics KPI, Food Cost and Estimated Contribution calculation correctness | DONE | PERF-002 | Independent SQL verified `29,565` mapped lines (`0` unmapped, `28,492` costed, `1,073` missing-cost data-entry gaps, Food Cost `₹1,561,083.54`), `8,273` orders, `₹5,621,031` netSales; `18/18` tests & `tsc` passed. |
| REG-002 | Organization and outlet data isolation | DONE — ACCEPTED WITH DOCUMENTED TEST LIMITATIONS | PERF-002 | `REG_002_ISOLATION_TEST_REPORT.md` finalized: `21/21` tests & `tsc` passed (cross-outlet guard, inactive-user guard, org/outlet cache isolation); multi-org DB integration isolation remains unverified by automated tests. |
| REG-003 | Role-based execution regression | DONE | PERF-002 | `REG_003_ROLE_EXECUTION_REGRESSION_REPORT.md` created: STAFF/OPERATION_MANAGER landing (`/dashboard/purchases-consumption`) executes zero Analytics/Sales/Profitability/P&L queries; ADMIN `/dashboard` scoped to Analytics; `21/21` tests & `tsc` passed. |

## Phase 7 — Infrastructure investigation, only if needed

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| INFRA-001 | VPS, container, PostgreSQL resource and network audit | DEFERRED | PERF-002 | Only start if app-level measurements show remaining infrastructure bottleneck. |

---

# 5. Current task control card

Only one task should be active at a time.

**Active task ID:** None (REG-003 DONE)  
**Task title:** All Phase 1–6 and REG-001..REG-003 tasks complete  
**Status:** DONE  
**Dependencies:** REG-003 — DONE  
**Scope:** N/A  
**Acceptance criteria:** N/A  
**Branch/commit at task start:** `performance` / `a2aad9f`  
**Out of scope:** `INFRA-001` (DEFERRED)  
**Verification commands/tests:** `21/21` unit tests, `npx tsc --noEmit`, `npm run build`  
**Expected files:** None  
**Risks:** None  
**Codex prompt issued:** Yes  
**Codex response received:** Yes  
**ChatGPT review:** REG-003 complete; awaiting final review

At task completion, replace this card with the next task's details and append the completed task to the execution log below. Do not erase its history.

---

# 6. Task execution protocol

For every task, ChatGPT should create a task brief containing:

1. **Task ID and title**
2. **Why this task exists** — evidence and problem.
3. **Expected outcome**
4. **In scope**
5. **Out of scope**
6. **Files/functions likely involved**
7. **Dependencies**
8. **Acceptance criteria** — observable and testable.
9. **Tests and verification**
10. **Safety constraints**
11. **Required Codex final response format**

Codex must return:
- Summary of changes.
- Exact files changed.
- Important implementation decisions.
- Tests/build/type checks run and results.
- Behavior verification against acceptance criteria.
- Before/after performance measurements where relevant.
- Remaining issues and newly discovered work.
- Any deviation from the approved scope and why.
- Git branch, commit and final status.
- Updated copy of this control document with task status and evidence.

**Do not let Codex silently expand scope.** If it discovers adjacent work, it should document the finding and propose a new task ID. Finish the current task safely or mark it BLOCKED if the finding is a genuine prerequisite.

---

# 7. Decision and change log

Append new entries; do not rewrite historical decisions.

| Date | ID | Decision / discovery | Impact on roadmap | Approved by |
|---|---|---|---|---|
| 2026-12-15 | LOG-001 | Role execution audit reports STAFF and OPERATION_MANAGER do not execute Analytics/Sales/P&L work on their landing routes. | Role-aware architecture audit completed; retain behavior and regression-test it. | User + ChatGPT review |
| 2026-12-15 | LOG-002 | Analytics page reportedly awaits all seven independent analytics functions across three sequential stages before returning JSX. | Prioritize progressive rendering with controlled query scheduling. | User + ChatGPT review |
| 2026-12-15 | LOG-003 | Analytics should become primary Dashboard at `/dashboard`; Executive Dashboard should move to `/dashboard/executive` and remain absent from sidebar. | Added ROUTE-001–003. | User |
| 2026-12-15 | LOG-004 | Petpooja ingestion and webhook security are separate workstream; app optimization assumes data already exists in PostgreSQL. | Keep ingestion audit deferred; track cache freshness boundary separately. | User + ChatGPT review |

---

# 8. Execution log

Append one entry per task. Keep enough detail for a new conversation to understand what happened.

## Template

### [TASK-ID] — [Task title]

- **Status:** NEEDS REVIEW / DONE / BLOCKED
- **Date:**
- **Branch / starting commit:**
- **Commit after implementation:**
- **Problem addressed:**
- **Changes made:**
- **Files changed:**
- **Acceptance criteria:** PASS / FAIL with evidence
- **Tests and checks:**
- **Performance measurements:**
- **Deviations from plan:**
- **New findings / follow-up task IDs:**
- **Outstanding issues:**
- **Next approved task:**
- **Final Git status:**

### `ANA-003` — Review and implement appropriate cache boundaries
- **Status:** DONE
- **Date:** 2026-12-16
- **Branch / Commit:** `performance` (`af25853` verified at start and end)
- **Problem addressed:** Cache boundaries (`analytics:tier1`, `analytics:tier2`, `analytics:lightweight`), invalidation completeness, and background refresh reliability.
- **Findings:** All web-app mutation paths (`purchases-consumption`, `operating-expenses`, `wastage`, `menu-cost`, `mapping`) invalidate `analytics-cache`; `/api/orders/petpooja` confirmed read-only fetch; separate `petpooja-sync` worker's 5-minute SWR stale window accepted (no Redis/pub-sub needed).
- **Application cache implementation changes:** None; test (`tests/analytics-cache.test.ts` failed background refresh test) and documentation changes only.
- **Tests and checks:** 6/6 cache tests (`tests/analytics-cache.test.ts`), 3/3 scheduler tests (`tests/analytics-scheduler.test.ts`), `npx tsc --noEmit`, and `npm run build` all passing.
- **Outstanding issues:** No RSC streaming integration test or Error Boundary render test (retained as coverage gaps from `ANA-001`).
- **Next approved task:** `ANA-004`, awaiting approval.

### `ANA-004` — Analytics behavior and performance verification
- **Status:** DONE (ChatGPT reviewed and approved on 2026-12-16)
- **Date:** 2026-12-16
- **Branch / Commit:** `performance` (`af25853`)
- **Environment:** Local PostgreSQL 16.14 (`gulmohar_analytics`), Node.js `v25.7.0`, outlet `KOZ-001`, range `2026-11-01`–`2026-11-30`.
- **Group A (medians vs PERF-001; negative = faster, positive = slower; 3-run indicative medians):**
  - `getAnalyticsKpiDashboardData`: `2,103.82 ms` vs `2,175.59 ms` (`-3.3%`, high run-to-run variation: `4091.20`, `2103.82`, `1840.77`)
  - `getTier2SalesAnalysisData`: `4,839.32 ms` vs `4,792.68 ms` (`+1.0%`, remains main bottleneck)
  - `getItemPerformance`: `55.14 ms` vs `61.21 ms` (`-9.9%`)
  - `getDailySalesPurchaseConsumption`: `11.40 ms` vs `14.26 ms` (`-20.1%`)
  - `getWastageAnalytics`: `8.67 ms` vs `8.85 ms` (`-2.0%`)
  - `getMonthlyPlReport`: `11.46 ms` vs `16.33 ms` (`-29.8%`)
  - `getProfitabilityTrend(6m)`: `69.39 ms` vs `59.50 ms` (`+16.6%`)
- **Group B (cold, 3 runs; not directly equivalent to PERF-001 staged total):** First lightweight section `188.35 ms`, `tier1Ms` `3,524.94 ms`, `tier2Ms` `5,020.29 ms`, `totalMs` `5,021.53 ms` (key observation: early lightweight section availability).
- **Cache (on `kl` lightweight key):** Fresh hit median `0.01 ms` (3 runs, throwing fetcher not called); stale immediate return `2.12 ms` (1 run using `[getItemPerformance, getDailySalesPurchaseConsumption]`; background refresh completion time not recorded); expired synchronous refetch `80.61 ms` (1 run using `[getItemPerformance, getDailySalesPurchaseConsumption]`, representative of lightweight subset only).
- **Limitations:** HTTP streaming skipped (`http://localhost:3000` not running); no browser-visible rendering measurement; no React Error Boundary render test; no RSC streaming integration test; no explicit analytics calculation/returned-value correctness verification in `ANA-004`.
- **Tests and checks:** 9/9 (`analytics-cache.test.ts` 6/6 + `analytics-scheduler.test.ts` 3/3), `npx tsc --noEmit` passing.
- **Next approved task:** `SALES-001` (READY, awaiting approval).

### `SALES-001` — Deep-Dive Sales Query, Calculation and Rendering Audit
- **Status:** DONE (approved by ChatGPT on 2026-12-17)
- **Date:** 2026-12-16
- **Branch / commit:** `performance` / `af25853`
- **Problem addressed:** Read-only end-to-end audit of `/dashboard/sales` query execution, 12-function latencies, caching, and rendering flow.
- **Findings:** `getSalesPageData` executes 12 functions in 3 sequential `Promise.all` stages (4+4+4) inside a single grouped `getOrSetAnalyticsCache` (`domain: "sales"`). Three functions dominate cold latency (`getProductProfitability` 4,912.82 ms, `getSalesSummary` 4,798.53 ms, `getItemSalesRanking` 4,331.75 ms); six trend/breakdown functions take ~880–1,510 ms each; three lightweight functions take < 35 ms each. Full report in `docs/implementation-plan/SALES_PERFORMANCE_AUDIT.md`.
- **Files created/modified:** `docs/implementation-plan/SALES_PERFORMANCE_AUDIT.md`, `docs/implementation-plan/PROJECT_EXECUTION_CONTROL_Gulmohar_Insights.md`.
- **Tests and checks:** Read-only local benchmark (`KOZ-001`, `2026-11-01`–`2026-11-30`, 3 runs per function via `npx tsx --conditions=react-server -`). No application code or tests modified.
- **Next approved task:** `SALES-002` (pending `SALES-001` review and approval).

### `SALES-002` — Implement Approved Sales Optimizations
- **Status:** NEEDS REVIEW
- **Date:** 2026-12-17
- **Branch / commit:** `performance` / `af25853`
- **Problem addressed:** Eliminated 6× repeated `getSalesInRange` and 3× repeated `getSaleItemsInRange` calls in `getSalesPageData`, added `scheduleHeavyAnalytics` (`maxConcurrent = 2`) concurrency control, and wrapped `SalesContent` in `<Suspense>` + `AnalyticsSectionBoundary` inside `PageContainer`.
- **Files modified:** `src/lib/analytics/sales.ts`, `src/lib/analytics/profitability.ts`, `src/app/dashboard/sales/page.tsx`, `docs/implementation-plan/PROJECT_EXECUTION_CONTROL_Gulmohar_Insights.md`.
- **Tests and checks:** `npx tsx --conditions=react-server --test tests/sales-optimization.test.ts tests/analytics-cache.test.ts tests/analytics-scheduler.test.ts` (11/11 passed); `npx tsc --noEmit` (passed).
- **Rendering & concurrency:** `SalesPage` now uses 3 independent `<Suspense>` + `<AnalyticsSectionBoundary>` sections (`Sales Overview & Trends`, `Order Health`, `Unmapped Menu Items`); `getSalesPageData` is bounded by `scheduleHeavyAnalytics` (`maxConcurrent = 2`) with `a2aad9f` query reuse.
- **Next approved task:** `SALES-003` (NOT STARTED, pending `SALES-002` review).

### `SALES-003` — Benchmark Sales
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Measurements (`KOZ-001`, `2026-11-01`–`2026-11-30`, single-iteration):**
  - Cold core: `4,902.84 ms` (Stage 1 fetch: `3,745.63 ms`, Stage 2 in-memory aggregation: `28.64 ms`, Stage 3 remaining: `1,127.50 ms`)
  - Warm cache: `0.07 ms`
  - Current + previous comparison (`2026-11-01..30` + `2026-10-02..31`): `4,926.36 ms`
- **Query reuse reductions:** `getSalesInRange` `6× → 1×`, `getSaleItemsInRange` `3× → 1×`, `getUnmappedSalesItems` `2× → 1×`, `getOrderHealth` `2× → 1×`.
- **Tests & build (from `SALES-002`):** `13/13` tests passed (`sales-optimization.test.ts`, `analytics-cache.test.ts`, `analytics-scheduler.test.ts`), `npx tsc --noEmit` passed, `npm run build` passed (51/51 static pages).
- **Limitations:** Measurements are single-iteration; original `SALES-001` individual-function timings are not directly comparable to the optimized combined workload, so no overall percentage improvement is claimed.
- **Next approved task:** `SHARED-001` (IN PROGRESS — Audit).

### `SHARED-001` — Consolidate Cross-Module Analytics Query & Cache Infrastructure
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f` (working-tree changes)
- **Changes:**
  - `src/app/dashboard/reports/page.tsx`: Reused a single `getSaleItemsInRange(range, scope)` fetch across `getSalesSummary` and `getProductProfitability`.
  - `src/app/dashboard/profitability/page.tsx`: Wrapped `getProfitabilityPageData` in `getOrSetAnalyticsCache` + `scheduleHeavyAnalytics`, keyed by `(domain: "analytics", organizationId, outletId, from, to, menuType)`.
  - `tests/sales-optimization.test.ts`: Added `profitability cache key isolates organization, outlet, date range, and menuType`.
- **Tests & build:** `14/14` tests passed (`sales-optimization.test.ts`, `analytics-cache.test.ts`, `analytics-scheduler.test.ts`), `npx tsc --noEmit` passed, `npm run build` passed (51/51 static pages).
- **Limitations:** No separate before/after timing benchmark was run for `/dashboard/reports` or `/dashboard/profitability`.
- **Next approved task:** `MODULE-001` (READY, awaiting approval).

### `MODULE-001` — P&L and Profitability Pages Optimization
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f` (working-tree changes)
- **Changes & decisions:**
  - `src/app/dashboard/profitability/page.tsx`: Wrapped `ProfitabilityContent` in `<Suspense>` + `<AnalyticsSectionBoundary sectionName="Product Profitability">` inside `PageContainer`, preserving `getOrSetAnalyticsCache` + `scheduleHeavyAnalytics` (`SHARED-001`) and `menuType` key isolation.
  - `getUnmappedSalesSummary` (`src/lib/analytics/profitability.ts:185`): Retained as DB-side `prisma.salesOrderItem.aggregate` (not forced to reuse `getSaleItemsInRange`).
  - `src/app/dashboard/pl/page.tsx`: Preserved as-is (`getMonthlyPlReport` ~11–16 ms).
- **Tests & build:** `14/14` tests passed (`sales-optimization.test.ts`, `analytics-cache.test.ts`, `analytics-scheduler.test.ts`), `npx tsc --noEmit` passed, `npm run build` passed (51/51 static pages).
- **Limitations:** No separate before/after timing benchmark was run for `/dashboard/profitability`.
- **Next approved task:** `MODULE-002` (READY, awaiting approval).

### `MODULE-002` — Purchases & Consumption Audit
- **Status:** DONE (no code changes required)
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:** `/dashboard/purchases-consumption` uses lightweight month/outlet-scoped queries, has no heavy `SalesOrder` analytics bottleneck, and enforces `canAccessDashboardRoute`, `recorded_by_id` ownership checks, and `invalidateAnalyticsCache(organizationId, "analytics")` on mutations.
- **Next approved task:** `MODULE-003` (IN PROGRESS — Read-only audit complete, awaiting review).

### `MODULE-003` — Operating Expenses, Wastage and Breakage Audit
- **Status:** DONE (no code changes required)
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:** Wastage, Breakage, and Operating Expenses use lightweight outlet/date-scoped queries with `Prisma.Decimal` arithmetic and proper authorization. Wastage and Operating Expenses invalidate `analytics` cache on mutations; Breakage intentionally does not invalidate Analytics/P&L because it is not consumed by those calculations.
- **Next approved task:** `MODULE-004` (IN PROGRESS — Read-only audit complete, awaiting review).

### `MODULE-004` — Mapping, Menu Cost and Master Data Audit
- **Status:** DONE (no code changes required)
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:**
  - `resolveApplicableDishCost` (`src/lib/analytics/menu-cost.ts:14-27`) filters `effectiveFrom <= targetDate` and sorts descending by `effectiveFrom`, breaking same-day ties by descending `createdAt` (returns `null` if none). Historical sales-cost calculations are preserved unless a backdated `effectiveFrom` is inserted.
  - `getCanonicalDishName` (`src/lib/analytics/item-performance.ts:27-36`) performs string-based grouping (no `CanonicalDish` Prisma model), stripping only trailing `[D]`/`[T]` suffixes while preserving descriptors.
  - `reprocessHistoricalSalesItems` (`src/lib/mapping/reprocess-sales-items.ts:23-60`) is idempotent (only updates `productId: null` rows for `(outletId, petpoojaItemCode, itemName)` and surfaces `REPROCESSING_FAILED` with retry).
  - `Ingredient`/`Recipe` are used only in `/api/admin/ingredients` and `/api/admin/recipes` (not in Analytics Food Cost). Both `/api/dashboard/mapping` and `/api/dashboard/menu-cost` call `invalidateAnalyticsCache(organizationId)`.
- **Next approved task:** `MODULE-005` (READY, awaiting approval).

### `MODULE-005` — Users, Activity Logs and Operator Entry Audit
- **Status:** DONE (no code changes required)
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:**
  - **Users (`/dashboard/users`, `/api/admin/users`):** Enforces `organizationId: user!.organizationId` on `GET`, `POST`, and `PUT` (including `validOutlets` org check, `activeAdminCount` guard, and `prisma.$transaction` updates).
  - **Activity Logs (`/dashboard/activity-logs`, `/api/dashboard/activity-logs`):** Lightweight paginated/filtered retrieval; no heavy `SalesOrder` scans.
  - **Operator Entry (`/operator/entry`, `/api/operator/wastage`, `/api/operator/breakage`, `/api/operator/meta`):** Enforces `requireUser()` + `organizationId` / `authorizedOutlet.id` isolation, uses `prisma.$transaction` and `Prisma.Decimal` arithmetic.
- **Recommendation:** No code changes required; ready to mark `MODULE-005` **DONE** upon review and proceed to Phase 5 (`FE-001`).

### `FE-001` — Measure and Optimize Route-Level JavaScript Bundles
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Measurements (`.next/build-manifest.json` + `.next/server/app/**/page_client-reference-manifest.js`, uncompressed):**
  - Shared `rootMainFiles`: 5 chunks (`429.14 KB`).
  - Route-specific initial chunks: `/dashboard/analytics` (`1,470.69 KB`, 11 chunks, >900KB chart chunk), `/dashboard/sales` (`1,839.82 KB`, 12 chunks, >900KB chart chunk), `/dashboard/profitability` (`709.98 KB`, 11 chunks), `/dashboard/breakage` (`1,150.28 KB`, 13 chunks), `/dashboard/master-data` (`385.81 KB`), `/dashboard/wastage` (`382.59 KB`), `/dashboard/users` (`332.19 KB`), `/dashboard/operating-expenses` (`329.83 KB`), `/dashboard/menu-cost` (`328.01 KB`), `/dashboard/purchases-consumption` (`320.72 KB`), `/dashboard/mapping` (`319.92 KB`), `/dashboard/activity-logs` (`312.78 KB`), `/dashboard/reports` (`282.20 KB`), `/operator/entry` (`203.52 KB`, 6 chunks).
  - `src/app/dashboard/layout.tsx` and `src/components/layout/app-shell.tsx` contain **zero** `echarts`, `recharts`, or `Chart` imports, confirming restricted roles (`STAFF`, `OPERATOR`, `OPERATION_MANAGER`) do not download charting libraries.
- **Limitations:** Sizes are uncompressed `.next/static/chunks/` file sizes (gzip/brotli transfer sizes not measured); no code changes were made to avoid unnecessary `next/dynamic` client waterfalls.
- **Next approved task:** `FE-002` (READY, awaiting approval).

### `FE-002` — Review Chart/Table Rendering and Virtualization Opportunities
- **Status:** DONE (no code changes required)
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:**
  - `DataTable` (`src/components/dashboard/data-table.tsx:107,140,168`) already memoizes filtering/sorting with `useMemo` and paginates with `pageSize = 8` (`ProductPerformanceTable` also uses `pageSize={8}`), rendering at most 8 DOM rows at a time. Virtualization is unnecessary.
- **Limitations:** Browser-level React DevTools profiling was not performed.
- **Next approved task:** `UX-001` (READY, awaiting approval).

### `UX-001` — Remove Redundant Login `router.refresh()`
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f` (working-tree change)
- **Changes:** Removed redundant `router.refresh()` after `router.push(destination)` in `src/app/login/page.tsx:42` (`/api/auth/login` sets the `HttpOnly` session cookie before `router.push`, and all role destinations are dynamic RSC routes).
- **Verification:** `npx tsc --noEmit` passed; `npm run build` passed (51/51 static pages). *Limitation:* Browser-level login E2E was not executed in this step.
- **Next approved task:** `ROUTE-001` (READY, awaiting approval).

### `ROUTE-001` — Make Analytics the Primary Dashboard at `/dashboard`
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f` (working-tree changes)
- **Changes:**
  - `src/app/dashboard/page.tsx`: Replaced redirect with the Analytics Dashboard Server Component.
  - `src/app/api/auth/login/route.ts:82` & `src/app/login/page.tsx:40`: Updated ADMIN post-login destination/fallback to `/dashboard`.
  - `src/components/layout/nav-items.ts:43` & `src/components/layout/dashboard-route-meta.ts:11-14`: Updated sidebar label/href to `Dashboard` (`/dashboard`).
- **Verification:** `npx tsc --noEmit` passed; `npm run build` passed (`/dashboard` rendered as `ƒ` dynamic). *Limitation:* Browser-level login/role E2E was not executed in this step.
- **Next approved task:** `ROUTE-002` (READY, awaiting approval).

### `ROUTE-002` — Move Executive Dashboard to `/dashboard/executive`
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f` (working-tree changes)
- **Changes:**
  - `src/app/dashboard/executive/page.tsx`: Restored Executive Dashboard from `4b6dd24~1:src/app/dashboard/page.tsx`.
  - `src/components/layout/dashboard-route-meta.ts`: Added `"/dashboard/executive"` metadata (`Executive Dashboard`); kept absent from `nav-items.ts` sidebar.
- **Verification:** `npx tsc --noEmit` passed; `npm run build` passed (`/dashboard/executive` rendered as `ƒ` dynamic, 51/51 static pages, zero route conflicts). *Limitation:* Browser-level login/role E2E was not executed in this step.
- **Next approved task:** `ROUTE-003` (READY, awaiting approval).

### `ROUTE-003` — Redirect Legacy `/dashboard/analytics` to `/dashboard`
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f` (working-tree changes)
- **Changes:**
  - `src/app/dashboard/analytics/page.tsx`: Replaced duplicate Analytics page with server-side `redirect()` to `/dashboard`, preserving query parameters (`searchParams`).
  - `tests/route-authorization.test.ts`: Added route/auth/redirect tests (`17/17` total passing across `route-authorization.test.ts`, `sales-optimization.test.ts`, `analytics-cache.test.ts`, `analytics-scheduler.test.ts`).
- **Verification:** `17/17` tests passed (`route-authorization.test.ts`, `sales-optimization.test.ts`, `analytics-cache.test.ts`, `analytics-scheduler.test.ts`); `npx tsc --noEmit` passed; `npm run build` passed (`52/52` static pages generated). *Limitation:* Browser-level redirect/E2E testing was not performed.
- **Next approved task:** `CACHE-001` (READY, awaiting approval).

### `CACHE-001` — Verify Complete Application Cache Invalidation and Freshness
- **Status:** DONE (`VERIFIED WITH GAPS`)
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:** All web-app writers (`mapping`, `menu-cost`, `operating-expenses`, `purchases-consumption`, `wastage`) call `invalidateAnalyticsCache` with the correct `organizationId` and domain. Breakage is `NOT APPLICABLE`. Separate `petpooja-sync` worker process boundary is documented in `docs/implementation-plan/CACHE_INVALIDATION_AUDIT.md` for `CACHE-002`.
- **Verification:** `17/17` tests passed (`analytics-cache.test.ts`, `analytics-scheduler.test.ts`, `sales-optimization.test.ts`, `route-authorization.test.ts`).
- **Next approved task:** `CACHE-002` (NOT STARTED, awaiting approval).

### `CACHE-002` — Petpooja Ingestion-to-Dashboard Cache Freshness
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:** `petpooja-sync` runs as a separate daily 23:00 IST process writing to PostgreSQL. The existing 5-minute `STALE_TIME_MS` / 30-minute `GC_TIME_MS` SWR window (`src/lib/cache/analytics-cache.ts`) provides an acceptable bounded freshness guarantee without Redis, schema changes, or VPS worker changes. Documented in `docs/implementation-plan/PETPOOJA_CACHE_FRESHNESS_AUDIT.md`.
- **Verification:** `17/17` tests passed (`analytics-cache.test.ts`, `analytics-scheduler.test.ts`, `sales-optimization.test.ts`, `route-authorization.test.ts`). *Limitation:* Live VPS cross-process timing not executed locally.
- **Next approved task:** `PERF-002` (READY, awaiting approval).

### `PERF-002` — End-to-End Application Performance Regression and Benchmark
- **Status:** DONE (application-performance benchmark and regression review; follow-up `REG-001`..`REG-003` registered)
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Measurements (`KOZ-001`, `2026-11-01`–`2026-11-30`):**
  - Profitability (`/dashboard/profitability`, `menuType="ALL"`, 484 products): Cold `2,758.49 ms`, Warm `0.01 ms`.
  - Preserved `PERF-001` / `ANA-004` (`/dashboard`) and `SALES-003` (`/dashboard/sales`) baselines in `docs/implementation-plan/FINAL_PERFORMANCE_REGRESSION_REPORT.md`.
- **Verification:** `17/17` unit tests, `npx tsc --noEmit`, and `npm run build` (52/52 static pages) passed. `INFRA-001` remains **DEFERRED** (no VPS bottleneck indicated).
- **Limitations:** Browser-level E2E/hydration profiling and live HTTP TTFB streaming were not executed.
- **Next approved task:** `REG-001` (READY, awaiting approval).

### `REG-001` — Analytics KPI, Food Cost and Estimated Contribution Calculation Correctness
- **Status:** DONE
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:** Independent SQL (`KOZ-001`, `2026-11-01`–`2026-11-30`) verified `29,565` mapped sales-item lines (`0` unmapped), `28,492` costed lines, `1,073` missing-cost lines (classified as **DATA-ENTRY GAPS**, not application defects), and independent Food Cost of `₹1,561,083.54`. Food Cost and Estimated Contribution are expected to calculate correctly once all required material costs are entered with valid effective dates; post-entry recalculation has not yet been verified.
- **Verification:** `18/18` unit tests passed (`reg-001-calculations.test.ts`, `analytics-cache.test.ts`, `analytics-scheduler.test.ts`, `sales-optimization.test.ts`, `route-authorization.test.ts`); `npx tsc --noEmit` passed.
- **Next approved task:** `REG-002` (READY, awaiting approval).

### `REG-002` — Organization and Outlet Data Isolation (Phase 1 Read-Only Audit)
- **Status:** DONE (reviewed)
- **Date:** 2026-12-23
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:** `resolveRestaurantContext` (`src/lib/context/restaurant-context.ts:18-45`) derives `organizationId` and `outletId` strictly server-side from `requireUser()` + `restaurantConfig.outletCode`, enforcing `outlet.organizationId === user.organizationId` and `userOutletAssignment` for operators. Analytics, Sales, Profitability, and `analytics-cache.ts` all scope by `organizationId` + `outletId`. No cross-tenant or cross-outlet exposure found (`NO ISSUE`).
- **Next approved task:** `REG-002` Phase 2.

### `REG-002` — Organization and Outlet Data Isolation (Phase 2 Tests & Closure)
- **Status:** DONE — ACCEPTED WITH DOCUMENTED TEST LIMITATIONS
- **Date:** 2026-12-24
- **Branch / commit:** `performance` / `a2aad9f`
- **Verification:** `21/21` combined tests passed (`reg-002-isolation.test.ts`, `reg-001-calculations.test.ts`, `analytics-cache.test.ts`, `analytics-scheduler.test.ts`, `sales-optimization.test.ts`, `route-authorization.test.ts`); `npx tsc --noEmit` passed.
- **Limitations:** `node:test`'s `mock.method` cannot stub Prisma `Proxy` delegates; multi-organization/multi-outlet database integration isolation remains unverified by automated tests.
- **Next approved task:** `REG-003` (READY, awaiting approval).

### `REG-003` — Role-Based Execution Regression
- **Status:** DONE
- **Date:** 2026-12-24
- **Branch / commit:** `performance` / `a2aad9f`
- **Findings:** STAFF and OPERATION_MANAGER land on `/dashboard/purchases-consumption` (zero Analytics/Sales/Profitability/P&L queries, `320.72 KB` route JS, no ECharts chunk). ADMIN lands on `/dashboard` (3 Analytics sections only). `layout.tsx` and `app-shell.tsx` execute zero Analytics queries and import zero chart libraries.
- **Verification:** `21/21` unit tests passed; `npx tsc --noEmit` passed. *Limitation:* Browser-level login/role E2E not executed.
- **Next approved task:** None (`INFRA-001` remains DEFERRED).

---

# 9. New finding / scope-change register

Any new issue discovered during implementation goes here before it changes the roadmap.

| Finding ID | Discovered during | Finding | Severity/impact | Proposed task ID | Decision |
|---|---|---|---|---|---|
| FIND-001 | Analytics audit | Exact per-function timings were not measured; suspected expensive functions are inference only. | Needed to choose optimization order reliably. | PERF-001 | READY |
| FIND-002 | Cache audit | Petpooja API route and separate worker may not invalidate web process-local cache. | Data freshness risk, not necessarily page-render performance. | CACHE-002 | Deferred to cache phase |
| FIND-003 | Login audit | `router.refresh()` may be redundant; actual navigation benefit needs verification. | Login UX. | UX-001 | Scheduled separately |

---

# 10. How to use this file across conversations

At the start of a new ChatGPT conversation:
1. Upload this file.
2. Say: **"Continue Gulmohar Insights using this Project Execution Control. First tell me the current phase, completed tasks, active task, blockers and next task. Do not issue a Codex prompt until we agree."**
3. ChatGPT should read the file and continue from its recorded state, not reconstruct the plan from memory.

After every Codex task:
1. Paste the complete Codex response into ChatGPT.
2. ChatGPT checks it against the task ID and acceptance criteria.
3. ChatGPT decides whether the task is DONE, NEEDS REVIEW, BLOCKED or requires a follow-up task.
4. Codex updates this same control file.
5. User keeps the latest version in the repository and uploads it in a new conversation when needed.

**The repository copy is the source of truth.** ChatGPT conversation memory is supplementary, not the project tracker.

---

## Execution Log — Day Special Mapping and Analytics (2026-12-24)

- **Branch / Commit:** `dev` @ `a11679b` (uncommitted working-tree changes)
- **Status:** IMPLEMENTED (pending user review; no commit/push/deploy)
- **Affected Files:**
  - `src/lib/mapping/day-special.ts` — Added `isDaySpecialItemName()` (`/^ds\s*-\s*/i`).
  - `src/components/dashboard/mapping-dialog.tsx` — Added `Mark as Day Special` checkbox initialized from `item.menuType === "DAY_SPECIAL" || isDaySpecialItemName(item.itemName)`, sent `isDaySpecial` in `POST /api/dashboard/mapping`.
  - `src/app/api/dashboard/mapping/route.ts` — Persists `menuType: "DAY_SPECIAL"` on `create_new` when `isDaySpecial === true`; on `link_existing`, updates `menuType` to `"DAY_SPECIAL"` only when `prod.menuType === "NORMAL"` and no other `salesOrderItem` records are mapped to that `Product`.
  - `src/lib/analytics/item-performance.ts` — Updated `consolidateAndPartitionItemPerformance` so `topSelling` retains Normal + `DAY_SPECIAL` while `lowestSelling` and `nonMoving` exclude `DAY_SPECIAL` (handling mixed canonical dish variants).
  - `tests/day-special.test.ts` — Added 4 focused tests for prefix detection and `consolidateAndPartitionItemPerformance`.
- **Verification:**
  - `node --import tsx --test tests/day-special.test.ts`: 4/4 passed.
  - `npx tsc --noEmit`: passed.
  - `npm run build`: passed.
- **Remaining Risks / Limitations:**
  - Browser UI verification and live database write verification were not performed in this run.
  - Mapping API route persistence was verified by code inspection and TypeScript compilation, not live DB integration tests.

### Day Special Safety Gap Fixes (2026-12-24)

- **Shared-Product Guard (`src/app/api/dashboard/mapping/route.ts`):**
  - Updated `link_existing` to check both `tx.salesOrderItem.count` (excluding current `itemName`/`petpoojaItemCode`) and `tx.outletProductSetting.count` (excluding current `outletId`/`petpoojaItemId`) before updating `Product.menuType` from `"NORMAL"` to `"DAY_SPECIAL"`.
- **API & UI Feedback (`src/app/api/dashboard/mapping/route.ts`, `src/components/dashboard/mapping-dialog.tsx`):**
  - Added backward-compatible `classificationStatus` (`"APPLIED" | "PRESERVED_DAY_SPECIAL" | "SKIPPED_SHARED"`) and `classificationMessage` to `POST /api/dashboard/mapping`.
  - `MappingDialog` now displays `toast.warning` when reclassification is skipped on a shared product and `toast.info` when an existing `DAY_SPECIAL` classification is preserved.
- **Verification:**
  - `node --import tsx --test tests/day-special.test.ts`: 4/4 passed (exit code `0`).
  - `npx tsc --noEmit`: passed (exit code `0`).
  - `npm run build`: passed (exit code `0`).

---

## Future / Pending Implementations Reference

- **Dedicated QA / Demo Environment** — Status: **Pending — Not Started**. Tracked in [PENDING_IMPLEMENTATIONS.md](PENDING_IMPLEMENTATIONS.md).

### Day Special Dish Tab in Menu Cost (2026-12-24)

- **API / Analytics (`src/lib/analytics/menu-cost.ts`):**
  - Added `menuType` to `prisma.product.findMany` selection and returned `menuItems` objects.
- **UI (`src/components/dashboard/menu-cost-dashboard.tsx`):**
  - Added `Day Special Dish` as the final tab, filtering `filteredCostingItems` by `menuType === "DAY_SPECIAL"`.
  - Reused the existing Dish Costing table, `Missing Cost` badge, and `Add Cost` / `Update Cost` dialog workflow, with an empty-state message when no Day Special dishes exist.
- **Verification:**
  - `node --import tsx --test tests/day-special.test.ts`: 4/4 passed (exit code `0`).
  - `npx tsc --noEmit`: passed (exit code `0`).
  - `npm run build`: passed (exit code `0`).

### Global Date Filter Scope Cleanup (2026-12-24)

- **Route-Based Visibility (`src/components/layout/dashboard-route-meta.ts`, `src/components/layout/header.tsx`):**
  - Added `shouldShowGlobalDateFilter(pathname)` and gated `<DateRangeControl />` in `Header` so it renders only on `/dashboard`, `/dashboard/executive`, `/dashboard/sales`, `/dashboard/profitability`, `/dashboard/pl`, `/dashboard/reports`, `/dashboard/wastage`, `/dashboard/breakage`, and `/dashboard/manpower`.
  - Hidden on `/dashboard/mapping`, `/dashboard/menu-cost`, `/dashboard/master-data`, `/dashboard/purchases-consumption`, `/dashboard/operating-expenses`, `/dashboard/users`, `/dashboard/activity-logs`, `/dashboard/documentation`, and `/orders`.
- **Non-Analytics Dependency Audit:**
  - Confirmed none of the 8 non-analytics `/dashboard/*` pages read `searchParams` or call `resolveDateRange()`.
  - `/orders` retains `parseGlobalRangeParams` for `getOrdersPage` table/API compatibility while hiding the global header date picker.
- **Verification:**
  - `npx tsc --noEmit`: passed (exit code `0`).
  - `npm run build`: passed (exit code `0`).

### Independent Orders Date Filter & 30-Day Default (2026-12-24)

- **Server Page (`src/app/orders/page.tsx`):**
  - Removed `parseGlobalRangeParams()` dependency.
  - Added `resolveOrdersRange(params)` which reads independent `ordersFrom` / `ordersTo` query params and defaults to `resolveDateRange({ preset: "last30Days" })`.
- **Client Table (`src/components/orders/orders-page-client.tsx`):**
  - Updated `navigate(page, dates)` to write `ordersFrom` and `ordersTo` instead of global `range`/`from`/`to`, preserving global analytics URL parameters untouched during Orders pagination and date-filter interactions.
- **Verification:**
  - `npx tsc --noEmit`: passed (exit code `0`).
  - `npm run build`: passed (exit code `0`).

### Clickable Dish Details Sidebar for Lowest Selling & Non-Moving Items (2026-12-24)

- **UI (`src/components/dashboard/item-performance-section.tsx`):**
  - Made rows in both **Lowest Selling Items** and **Non-moving Items** clickable and keyboard-accessible (`role="button"`, `tabIndex={0}`, `Enter`/`Space`, `cursor-pointer`, `focus-visible` ring).
  - Reused `DetailDrawer` (`src/components/ui/detail-drawer.tsx`) to display the selected `ConsolidatedDishEntry`: canonical `dishName`, source section description (`From Lowest Selling Items` / `From Non-moving Items`), `dineInQty`, `deliveryQty`, `takeawayQty`, `totalQty` (displaying `0` clearly), and `inr(amount)`.
  - Preserved all existing `consolidateAndPartitionItemPerformance()` calculations, `DAY_SPECIAL` exclusion, and `Top Selling Items` behaviour.
- **Verification:**
  - `node --import tsx --test tests/item-performance.test.ts tests/day-special.test.ts`: 5/5 passed (exit code `0`).
  - `npx tsc --noEmit`: passed (exit code `0`).
  - `npm run build`: passed (exit code `0`).

### Authoritative CanonicalDish.name Resolution in Item Performance (2026-12-24)

- **Analytics (`src/lib/analytics/item-performance.ts`):**
  - Added optional `canonicalDishName?: string | null` to `RawProductPerformanceRow`.
  - Updated `getItemPerformance()` SQL to `LEFT JOIN canonical_dishes cd ON cd.id = p.canonical_dish_id AND cd.is_active = true` and project `cd.name AS canonical_dish_name`.
  - Updated `consolidateRows()` to prefer `r.canonicalDishName?.trim()` when present, falling back to `getCanonicalDishName(r.itemName, r.menuType)` for standalone products.
- **Tests (`tests/item-performance.test.ts`):**
  - Added regression assertions for `CanonicalDish.name` grouping across `NORMAL`, `DELIVERY`, and `TAKEAWAY` variants, `(Dry)` / `(Gravy)` descriptor preservation, and standalone `canonicalDishName: null` fallback.
- **Verification:**
  - `node --import tsx --test tests/item-performance.test.ts tests/day-special.test.ts`: 5/5 passed (exit code `0`).
  - `npx tsc --noEmit`: passed (exit code `0`).
  - `npm run build`: passed (exit code `0`).

### Petpooja API 9 (Purchase) & API 11 (Consumption) Integration (2026-12-24)

- **Prisma Schema (`prisma/schema.prisma`):**
  - Added `PetpoojaPurchaseInvoice` (`@@unique([outletId, purchaseId])`), future-ready `PetpoojaPurchaseItem`, `PetpoojaConsumptionInvoice` (`@@unique([outletId, saleId])`), and future-ready `PetpoojaConsumptionItem`.
  - Validated with `npx prisma validate` (passed).
- **Shared Credentials (`.env.example`):**
  - Reuses `PETPOOJA_APP_KEY`, `PETPOOJA_APP_SECRET`, `PETPOOJA_ACCESS_TOKEN`, and adds `PETPOOJA_MENU_SHARING_CODE` (`57175` for Gulmohar Restaurant).
- **API 9 & API 11 Client & Sync (`src/lib/petpooja/inventory-client.ts`, `src/lib/petpooja/inventory-sync.ts`):**
  - `fetchAllPurchaseInvoices` (`https://api.petpooja.com/V1/thirdparty/get_purchase/`, 50/page `refId` = last `purchase_id`).
  - `fetchAllConsumptionInvoices` (`https://api.petpooja.com/V1/thirdparty/get_sales/`, `slType: "sale"`, 50/page `refId` = last `sale_id`).
  - `syncPurchaseInvoices`, `syncConsumptionInvoices` (idempotent upserts, separate from POS `sales_orders`), and `getConsumptionDepartmentSummary` (`prisma.petpoojaConsumptionInvoice.groupBy` by `department`).
- **Tests (`tests/petpooja-inventory.test.ts`):**
  - 4/4 passed (`node --import tsx --test tests/petpooja-inventory.test.ts`).

### Petpooja Consumption Invoice Naming Standardization (2026-12-25)

- **Distinction:** Petpooja API 11 uses the endpoint name `get_sales`, the response collection `sales[]`, and the identifier `sale_id`. In Gulmohar, these records are treated as **Consumption Invoices** (`PetpoojaConsumptionInvoice` / `petpooja_consumption_invoices`) because they represent inventory/department consumption, not customer POS sales.
- **Changes:**
  - `prisma/schema.prisma`: Renamed `PetpoojaConsumptionInvoice.saleId` (`@map("sale_id")`) to `consumptionInvoiceId` (`@map("consumption_invoice_id")`) and `@@unique([outletId, consumptionInvoiceId])`.
  - `src/lib/petpooja/inventory-client.ts`: Renamed `mapConsumptionInvoiceRecord()` to `mapPetpoojaConsumptionInvoice()` and `MappedConsumptionInvoice.saleId` to `consumptionInvoiceId`. At the API boundary only, `response.sales`, `record.sale_id`, `slType: "sale"`, and `refId` (last `sale_id`) are preserved.
  - `src/lib/petpooja/inventory-sync.ts`: Updated `syncConsumptionInvoices()` upsert key to `outletId_consumptionInvoiceId`.
  - `tests/petpooja-inventory.test.ts`: Updated assertions to `mapPetpoojaConsumptionInvoice` / `consumptionInvoiceId`.
- **Verification:** `npx prisma validate`, `npx prisma generate`, `tests/petpooja-inventory.test.ts` (10/10 passed), `npx tsc --noEmit`, and `npm run build` all passed (exit code `0`).
