# Authentication & User Management Audit

## 1. Authentication Architecture
- **Login / Logout / Me APIs:** `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/api/auth/me/route.ts`.
- **Password Hashing (`src/lib/auth/password.ts`):** Uses Node `crypto` scrypt/salted hashing; verified on login.
- **Sessions (`src/lib/auth/session.ts` & `UserSession`):** Database-backed sessions in `user_sessions` storing `sessionTokenHash` (SHA-256), `expiresAt`, and `userId`.
- **Route Protection (`src/middleware.ts` & `src/lib/auth/scope.ts`):**
  - Middleware enforces authentication on `/dashboard/*`, `/operator/*`, and `/api/*` (except `/api/auth/login`).
  - Server-side `getCurrentUser()` and `resolveRestaurantContext(user)` in `src/lib/auth/scope.ts` enforce active user status, organization matching, and outlet assignment.
  - Deactivating a user (`isActive: false`) blocks login and `getCurrentUser()` checks.

## 2. Existing Roles & Accounts
- **Roles:** Hardcoded `ADMIN`, `MANAGER`, and `OPERATOR` (`UserAccount.role` + `src/lib/auth/permissions.ts`).
- **Existing `user_accounts`:**
  - `ADMIN`: `admin`, `admin_user_test`, `admin_master_test`
  - `MANAGER`: `mgr_multi_outlet`, `mgr_single_outlet`, `mgr_master_test` (active); `manager`, `manager@gulmohar.local` (inactive)
  - `OPERATOR`: `op_master_test`, `op_manager_test`, `operator_outlet_a` (active); `operator`, `operator@asd.com` (inactive)

## 3. User Management Capabilities
- `src/app/dashboard/users/page.tsx` and `src/app/api/admin/users/*`: Supports creating users, assigning roles, assigning outlets, activating/deactivating accounts, and resetting passwords.
