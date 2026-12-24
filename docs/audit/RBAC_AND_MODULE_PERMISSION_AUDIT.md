# RBAC & Module Permission Audit

## 1. Current Module Access
- **Admin (`ADMIN`):** Full access to all `/dashboard/*` pages, `/api/dashboard/*`, and `/api/admin/*`.
- **Manager (`MANAGER`):** Treated as organization-wide executive/CEO in `src/middleware.ts` (full `/dashboard/*` access except `/dashboard/outlets` and `/api/admin/outlets`).
- **Operator (`OPERATOR`):** Restricted in `src/middleware.ts` to `/operator/entry` and `/api/operator/*`; blocked from `/dashboard/*` and `/api/admin/*`.

## 2. Security Gaps Identified
1. **Manager vs. Operation Manager:** Existing `MANAGER` has full Analytics, P&L, and Profitability access in `middleware.ts`, which does **not** match the proposed `Operation Manager` role (no Analytics, P&L, or User Management).
2. **Staff vs. Operator:** Existing `OPERATOR` is locked to `/operator/entry` and cannot access `/dashboard/purchases-consumption`, `/dashboard/operating-expenses`, `/dashboard/wastage`, or `/dashboard/breakage` for create/edit.
3. **Master Data Endpoints:** `/api/admin/wastage-items`, `/api/admin/breakage-items`, `/api/admin/reasons`, and category creation in `/api/dashboard/operating-expenses` / `/api/dashboard/purchases-consumption` need explicit role-level separation between `ADMIN`, `OPERATION_MANAGER`, and `STAFF`.

## 3. Proposed Target Matrix (Admin / Operation Manager / Staff)
| Module | Admin | Operation Manager | Staff |
|---|---|---|---|
| Analytics / P&L / Profitability | Full | Denied | Denied |
| Purchases & Consumption (Entries) | Full | Create / Edit | Create / Edit |
| Operating Expenses (Entries) | Full | Create / Edit | Create / Edit |
| Wastage & Breakage (Entries) | Full | Create / Edit | Create / Edit |
| Operational Master Data (Categories/Items) | Full | Create / Edit / Toggle | Denied |
| User Management & Admin Settings | Full | Denied | Denied |
| Activity / Audit Logs | Full | Denied | Denied |
