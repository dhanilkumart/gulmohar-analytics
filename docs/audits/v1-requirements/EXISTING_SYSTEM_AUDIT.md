# Existing System Audit

**Status:** Read-only audit of `gulmohar-analytic-dashboard` (branch `dev`).

## 1. Architecture & Stack
- **Frontend/Backend:** Next.js 16.3.4 (App Router, Turbopack), React, TypeScript, Tailwind CSS, shadcn/ui (`src/components/ui/`).
- **Database & ORM:** PostgreSQL 18 + Prisma 6.19.3 (`prisma/schema.prisma`, `src/lib/db/client.ts`).
- **Authentication & RBAC:** Session-cookie auth (`UserSession`, `LoginAttempt`) in `src/lib/auth/` (`scope.ts`, `permissions.ts`, `dashboard-sales-scope.ts`) with `ADMIN`, `MANAGER`, and `OPERATOR` roles and `UserOutletAssignment` outlet scoping.

## 2. Existing Pages & APIs
- **Dashboard Pages (`src/app/dashboard/`):** Overview (`page.tsx`), `sales`, `profitability`, `wastage`, `breakage`, `manpower`, `reports`, `master-data`, `users`, `documentation`.
- **Operational Pages:** `/orders` (`src/app/orders/`), `/operator/entry` (`src/app/operator/entry/`).
- **Admin APIs (`src/app/api/admin/`):** CRUD for `products`, `departments`, `ingredients`, `recipes`, `reasons`, `breakage-items`, `preparation-items`, `users`.
- **Operational/Dashboard APIs:** `api/dashboard/{wastage,breakage,preparation,outlets}`, `api/operator/{wastage,breakage,meta}`, `api/orders/{petpooja,[id]}`.

## 3. Existing Analytics & Data Loaders
- **Sales (`src/lib/data/sales.ts`, `src/lib/analytics/sales.ts`):** Reads `SalesOrder` & `SalesOrderItem` from PostgreSQL, filtering `status = 'Success'` for revenue.
- **Wastage, Breakage, Preparation (`src/lib/analytics/`):** Live Prisma-backed loaders exist (`live-wastage-prep.ts`, `wastage.ts`, `breakage.ts`, `preparation.ts`).
- **Mock-Only / Fixture Modules (`src/lib/data/`):** `operating-costs.ts`, `attendance.ts`, `employees.ts` still use `mock_data/` fixtures when `DATA_SOURCE=mock`.

## 4. Reusable Components
- `AppShell`, `DateRangeControl`, `ComparisonControl`, `OutletSelector`, `DataTable`, `ManagementAttention`, `ItemsNeedingAttention`, `RecordFormDialog`, `ConfirmDialog`, and Recharts-based chart components in `src/components/dashboard/`.

