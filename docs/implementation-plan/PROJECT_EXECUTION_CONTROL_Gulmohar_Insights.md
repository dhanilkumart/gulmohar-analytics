# Gulmohar Insights — Project Execution Control

> **Purpose:** Single source of truth for architecture decisions, implementation roadmap, active work, verification and handoff between ChatGPT and Codex.
>
> **Operating rule:** Do not replace this plan when new findings appear. Update it, preserve the original roadmap, record deviations, and return to the approved sequence.

**Last updated:** 2026-12-16  
**Project:** Gulmohar Insights  
**Repository:** `git@github.com:dhanilkumart/gulmohar-analytics.git`  
**Last audited branch/commit:** `main` / `af25853` (historical; verify before work)  
**Current phase:** Phase 3 — Sales optimization (`SALES-002` NEEDS REVIEW)  
**Current active task:** SALES-002 — NEEDS REVIEW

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
| SALES-001 | Deep-dive Sales query, calculation and rendering flow | NEEDS REVIEW | ANA-004 | Sales baseline and bottleneck report (`SALES_PERFORMANCE_AUDIT.md`). |
| SALES-002 | Implement approved Sales optimizations | NEEDS REVIEW | SALES-001 | Query reuse (`getSalesInRange` 6x->1x, `getSaleItemsInRange` 3x->1x), `scheduleHeavyAnalytics`, `<Suspense>` + `AnalyticsSectionBoundary`. |
| SALES-003 | Benchmark Sales | NOT STARTED | SALES-002 | Before/after measurements and regression checks. |

## Phase 4 — Shared architecture and remaining modules

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| SHARED-001 | Identify and consolidate genuinely duplicated analytics/query logic | NOT STARTED | ANA-004, SALES-003 | Shared services only where semantics match; no formula changes. |
| MODULE-001 | Audit and optimize P&L and Profitability pages | NOT STARTED | SHARED-001 | Query, calculation and rendering evidence. |
| MODULE-002 | Audit and optimize Purchases & Consumption | NOT STARTED | SHARED-001 | Query, API, table and interaction performance evidence. |
| MODULE-003 | Audit and optimize Operating Expenses, Wastage and Breakage | NOT STARTED | SHARED-001 | Query, API, table and interaction performance evidence. |
| MODULE-004 | Audit and optimize Mapping, Menu Cost and Master Data | NOT STARTED | SHARED-001 | Query, API, table and interaction performance evidence. |
| MODULE-005 | Audit Users, Activity Logs and Operator Entry | NOT STARTED | SHARED-001 | Query, API and interaction performance evidence. |

## Phase 5 — Frontend, navigation and product routing

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| FE-001 | Measure and optimize route-level JavaScript bundles | NOT STARTED | ANA-004, SALES-003 | Actual bundle evidence; heavy libraries loaded only where needed. |
| FE-002 | Review chart/table rendering and virtualization opportunities | NOT STARTED | FE-001 | Evidence-based changes and interaction measurements. |
| UX-001 | Verify and remove redundant login `router.refresh()` if confirmed | NOT STARTED | Role audit | Login navigation verified; no redirect/session regression. |
| ROUTE-001 | Make Analytics the primary Dashboard at `/dashboard` | NOT STARTED | Role audit | ADMIN lands at `/dashboard`; title/metadata/permissions/tests correct. |
| ROUTE-002 | Move Executive Dashboard to `/dashboard/executive` | NOT STARTED | ROUTE-001 | Existing functionality preserved, direct URL works, absent from sidebar, authorization enforced. |
| ROUTE-003 | Handle legacy `/dashboard/analytics` route | NOT STARTED | ROUTE-001 | Legacy URL safely redirects or aliases to canonical Dashboard; bookmarks remain usable. |

## Phase 6 — Cache freshness and end-to-end validation

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| CACHE-001 | Verify complete application cache invalidation/freshness | NOT STARTED | ANA-004, SALES-003 | All relevant data writers and process boundaries documented and tested. |
| CACHE-002 | Address Petpooja ingestion-to-dashboard cache freshness | NOT STARTED — separate ingestion boundary | CACHE-001 | Correct web/worker invalidation or safe freshness strategy demonstrated. |
| PERF-002 | End-to-end application performance regression and benchmark | NOT STARTED | Phases 2–6 | Comparable before/after results, no functional or data-scope regressions. |

## Phase 7 — Infrastructure investigation, only if needed

| Task ID | Task | Status | Dependencies | Completion evidence |
|---|---|---|---|---|
| INFRA-001 | VPS, container, PostgreSQL resource and network audit | DEFERRED | PERF-002 | Only start if app-level measurements show remaining infrastructure bottleneck. |

---

# 5. Current task control card

Only one task should be active at a time.

**Active task ID:** SALES-002  
**Task title:** Implement approved Sales optimizations  
**Status:** NEEDS REVIEW  
**Dependencies:** SALES-001 — NEEDS REVIEW  
**Scope:** Eliminate repeated `getSalesInRange` (6x) and `getSaleItemsInRange` (3x) reads, add `scheduleHeavyAnalytics` concurrency bound, and wrap `SalesPage` in `<Suspense>` + `AnalyticsSectionBoundary`.  
**Acceptance criteria:** Query reuse, calculation preservation, progressive rendering, bounded concurrency, and `npx tsc --noEmit` + tests passing.  
**Branch/commit at task start:** `performance` / `af25853`  
**Out of scope:** All unrelated roadmap tasks  
**Verification commands/tests:** Read-only inspection only  
**Expected files:** `docs/implementation-plan/PROJECT_EXECUTION_CONTROL_Gulmohar_Insights.md` (and optional Sales audit doc)  
**Risks:** None (read-only)  
**Codex prompt issued:** Yes  
**Codex response received:** Yes  
**ChatGPT review:** Pending SALES-001 audit review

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
- **Status:** NEEDS REVIEW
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
- **Tests and checks:** `npx tsx --test tests/analytics-cache.test.ts tests/analytics-scheduler.test.ts` (9/9 passed); `npx tsc --noEmit` (passed).
- **Next approved task:** `SALES-003` (NOT STARTED, pending `SALES-002` review).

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
