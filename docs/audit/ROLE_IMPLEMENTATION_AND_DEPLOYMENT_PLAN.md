# Role Implementation & Deployment Plan

## 1. Recommended Architecture
- Add `STAFF` and `OPERATION_MANAGER` roles alongside `ADMIN` (retaining `MANAGER`/`OPERATOR` for backward compatibility or migrating existing accounts explicitly).
- Centralize route & API permissions in `src/lib/auth/permissions.ts` and enforce them in both `src/middleware.ts` and every API route handler.
- Filter `Sidebar` navigation items by role using the same centralized permission map.

## 2. Local vs. VPS Deployment Strategy
- **Migrations:** Additive Prisma migrations (`CREATE TABLE activity_logs`, role enum/string updates) applied via `prisma migrate deploy` on VPS.
- **Seeding:** Idempotent seed scripts; never overwrite existing `user_accounts` passwords or active role assignments.
- **Testing Plan:** Automated tests for `ADMIN` full access, `OPERATION_MANAGER` operational + master-data access, `STAFF` entry-only access, denied Analytics/P&L/Admin access, cross-outlet isolation, and `ActivityLog` creation.

## 3. Phased Implementation Order
1. **Phase 1:** Centralize `permissions.ts` & add `STAFF` / `OPERATION_MANAGER` roles.
2. **Phase 2:** Add `ActivityLog` model, migration, and server-side audit helper.
3. **Phase 3:** Enforce role permissions in `middleware.ts`, `Sidebar`, and all API routes.
4. **Phase 4:** Update User Management UI (`/dashboard/users`) and add RBAC + audit tests.
