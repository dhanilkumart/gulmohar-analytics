# Security and Operational Readiness Audit (Stage 6)

**Audit Date:** 2026-12-03  
**Scope:** Read-only audit of authentication, authorization, outlet isolation, API validation, logging, containerization, and backup/restore readiness

---

## 1. Authentication, Session & Middleware Findings

| # | Area | Finding | Severity | Evidence |
|---|---|---|---|---|
| 1 | **Session Secret Fallback** | `getSecretKey()` falls back to hardcoded `DEFAULT_SECRET` if `SESSION_SECRET` is unset, even in `NODE_ENV === "production"`. `.env` currently lacks `SESSION_SECRET`. | **Critical** | `src/lib/auth/session.ts` |
| 2 | **Open Redirect on Login** | `returnUrl` query parameter is used without origin/path validation (`const destination = returnUrl \|\| data.redirectUrl \|\| "/dashboard"`). | **High** | `src/app/login/page.tsx` |
| 3 | **RSC Pages Missing DB Session Check** | `ManpowerPage` and `WastageDocumentationPage` do not call `requireUser()` / `getCurrentUser()`, relying solely on Edge middleware HMAC verification (which does not check `user_sessions.revokedAt` or `isActive`). | **Medium** | `src/app/dashboard/manpower/page.tsx`, `src/app/dashboard/documentation/page.tsx`, `src/middleware.ts` |
| 4 | **Middleware Dot-Path & Route Gaps** | `pathname.includes(".")` bypasses auth; operator middleware does not block `/orders` or `/api/dashboard/*` (must rely on endpoint checks). | **Medium** | `src/middleware.ts` |
| 5 | **RBAC Definition Drift** | `ROLE_PERMISSIONS` in `src/lib/auth/permissions.ts` is unused by routes/middleware and conflicts with actual `manager` access. | **Low** | `src/lib/auth/permissions.ts` |

---

## 2. API Validation, Outlet Isolation & Error Handling

1. **Department Creation Bug (`src/app/api/admin/departments/route.ts:140`)**: `POST` resolves `targetOutletId = await resolveSafeWriteOutletId(...)` but passes raw `outletId` into `prisma.department.create`, causing `500` when `outletId` is omitted.
2. **Missing Organization/Outlet Ownership Checks**:
   - `src/app/api/admin/preparation-items/route.ts` (`POST`, `PUT`) accepts arbitrary `departmentId` without verifying organization/outlet ownership.
   - `src/app/api/admin/products/route.ts` (`POST`) upserts `outletProductSetting` without verifying `override.outletId` belongs to `user.organizationId` (unlike `PUT`).
3. **Date/Quantity Validation Gaps**:
   - `src/app/api/dashboard/breakage/route.ts` (`PUT`) does not validate `qty > 0` or `!isNaN(qty)`; `POST` handlers in `breakage`, `preparation`, and `wastage` do not guard against `Invalid Date`.
4. **Raw Error Message Leakage**:
   - `manpower/route.ts`, `operating-expenses/route.ts`, `purchases-consumption/route.ts`, `pl/route.ts`, and `menu-cost/route.ts` catch all exceptions and return HTTP `400` with raw `error.message`.
5. **Petpooja Webhook (`src/app/api/orders/petpooja/route.ts`)**: Properly implements CSRF origin check, `Cache-Control: private, no-store`, strict restaurant ID verification, and redacted error responses.

---

## 3. Operational, Container & Backup Readiness

1. **Container Security & Runtime Files (`Dockerfile`, `compose.prod.yaml`)**:
   - `Dockerfile` runs `node server.js` as `root` (unlike `Dockerfile.sync` which uses `USER node`, `read_only: true`, `cap_drop: [ALL]`).
   - `Dockerfile` does not copy `docs/` into the `runner` stage, risking `ENOENT` on `/dashboard/documentation` (`src/lib/docs-renderer.ts`).
   - `compose.prod.yaml` lacks `healthcheck` and `logging` rotation (`max-size`/`max-file`).
2. **Backup & Restore**:
   - No automated backup/restore scripts exist in `scripts/` or `deploy/`. `docs/deployment/GULMOHAR_VPS_DEPLOYMENT_CHECKPOINT-N.md` notes backups are manual `pg_dump -Fc` and **never restore-tested**, with no retention policy.
3. **Dependencies (`package.json`)**:
   - Uses `"cn": "^0.2.6"` instead of `clsx` + `tailwind-merge`, and lists `"shadcn": "^4.21.0"` in runtime `dependencies`.

