# Developer Documentation — Restaurant & Outlet Configuration

## 1. Central Brand & Restaurant Configuration

All brand display labels and the active outlet code are centralized in **`src/config/restaurant.ts`**:

```ts
export const restaurantConfig = {
  name: "Gulmohar Restaurant",
  brandName: "Gulmohar Analytics",
  brandInitials: "GA",
  outletCode: "KOZ-001",
} as const;
```

### Recent Changes Made
- Added `brandName` (`"Gulmohar Analytics"`) and `brandInitials` (`"GA"`) to `src/config/restaurant.ts`.
- Updated `src/components/layout/user-menu.tsx` to fall back to `restaurantConfig.brandInitials` instead of hardcoded `"AG"`.
- Updated seed scripts (`prisma/seeds/seed.prod.ts`, `prisma/seeds/seed.dev.ts`, `prisma/seeds/verify-operator-api.ts`) and tests (`tests/restaurant-context.test.ts`, `tests/seed-prod.test.ts`) to use `Gulmohar Analytics` / `Gulmohar Restaurant`.

---

## 2. How to Configure a New Restaurant / Brand

1. **Update `src/config/restaurant.ts`**:
   - Set `name` (restaurant display name), `brandName` (dashboard/org name), `brandInitials` (2-letter avatar fallback), and `outletCode` (default active outlet code).
2. **Update Database (`organizations` table)**:
   - Each restaurant belongs to an `Organization` row (`id` UUID, `code`, `name`).
   - For a fresh setup, update `prisma/seeds/seed.prod.ts` (or `seed.dev.ts`).
   - For an existing database, update the `organizations.name` column via SQL (never change `id` UUIDs).

---

## 3. How to Add a New Outlet

1. **Create the `Outlet` record in PostgreSQL (`outlets` table)**:
   - `id`: Auto-generated UUID.
   - `organizationId`: UUID of the parent `Organization`.
   - `code`: Unique human-readable outlet code (e.g. `KOZ-002`, `BLR-001`).
   - `name`: Display name (e.g. `Gulmohar Restaurant - Kozhikode 2`).
   - `petpoojaRestId`: The restaurant ID provided by Petpooja for this outlet (used by `src/lib/petpooja/` to route incoming POS/inventory data).
   - `isActive`: `true`.
2. **Create Outlet Departments (`departments` table)**:
   - Add operational departments scoped to the new `outletId` (e.g. `D01` Kitchen, `D02` Service).
3. **Assign Users (`user_outlet_assignments` table)**:
   - Operators and managers must have an explicit row in `user_outlet_assignments` linking their `userId` to the new `outletId`.
   - User `organizationId` must match the outlet's `organizationId`.
4. **Connect Petpooja Integration**:
   - Configure the Petpooja webhook / inventory sync credentials for the new `petpoojaRestId`.
   - Petpooja ingestion (`src/lib/petpooja/`) resolves the target outlet using `petpoojaRestId`, separate from `restaurantConfig.outletCode`.
5. **Switch Active Outlet in App Config (if single-outlet deployment)**:
   - Update `restaurantConfig.outletCode` in `src/config/restaurant.ts` to match the new outlet's `code`.

---

## 4. Important Developer Rules

- **Never hardcode database UUIDs** in application code; always resolve outlets by `restaurantConfig.outletCode` + `user.organizationId` via `src/lib/context/restaurant-context.ts` and `src/lib/auth/scope.ts`.
- **Keep `code` and `petpoojaRestId` distinct**: `code` is the internal app identifier; `petpoojaRestId` is strictly for Petpooja API/webhook mapping.
