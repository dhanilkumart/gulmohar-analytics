# Activity Log & Audit Trail Review

## 1. Current Audit Capabilities
- **No dedicated `ActivityLog` or `AuditLog` table** exists in `prisma/schema.prisma`.
- Transactional models (`DailyPurchaseEntry`, `DailyConsumptionEntry`, `OperatingExpenseEntry`, `WastageRecord`, `BreakageRecord`) store `recordedById`, `updatedById`, `createdAt`, and `updatedAt`.

## 2. Missing Coverage
- Deletions are not logged (hard deletes remove `recordedById`/`updatedById` history).
- Master data changes (category creation, activation/deactivation) have no actor/before/after history.
- User management actions (role changes, password resets, account deactivation) are not recorded in an audit log.

## 3. Recommended Audit Event Structure
Add an `ActivityLog` (`activity_logs`) table written server-side inside API handlers/transactions:
- `id`, `organizationId`, `outletId?`, `actorUserId`, `actorRole`
- `action` (`CREATE` | `UPDATE` | `DELETE` | `STATUS_CHANGE` | `PASSWORD_RESET`)
- `module` (`PURCHASE` | `CONSUMPTION` | `EXPENSE` | `WASTAGE` | `BREAKAGE` | `MASTER_DATA` | `USER`)
- `entityId`, `beforeData` (Json?), `afterData` (Json?), `createdAt`
- Never log passwords, hashes, or session tokens.
