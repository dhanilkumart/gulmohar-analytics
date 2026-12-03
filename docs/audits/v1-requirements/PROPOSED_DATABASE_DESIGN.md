# Proposed Database Design (Minimal Version 1)

## Design Principles
- Reuse existing `Organization`, `Outlet`, `UserAccount`, `Category`, `Product`, `WastageRecord`, `BreakageItem`, and `BreakageRecord`.
- Avoid hardcoded category columns, duplicate product masters, or storing computed dashboard KPIs.
- Preserve historical values via effective-dated cost records and monthly entry tables.

## Minimum Schema Additions

1. **Dish Material Cost (`product_material_costs`):**
   - `id` (UUID PK), `organization_id` (FK), `product_id` (FK → `products.id`), `material_cost` (`Decimal(10,2)`), `effective_from` (`Date`), `created_by_id` (FK), `created_at` (`Timestamptz`).
   - Index: `(product_id, effective_from)`.

2. **Purchase Management (`purchase_categories`, `monthly_purchase_entries`):**
   - `purchase_categories`: `id` (UUID PK), `organization_id` (FK), `name`, `is_active` (Boolean), `created_at`, `updated_at`.
   - `monthly_purchase_entries`: `id` (UUID PK), `outlet_id` (FK), `category_id` (FK → `purchase_categories.id`), `month` (`Date`, 1st of month), `amount` (`Decimal(12,2)`), `notes` (nullable), `created_by_id`, `updated_by_id`, `created_at`, `updated_at`.
   - Unique: `(outlet_id, category_id, month)`.
   - *Future expansion:* Add `purchase_entry_items` referencing `monthly_purchase_entries.id` without rebuilding V1.

3. **Operating Expenses (`expense_categories`, `monthly_expense_entries`):**
   - `expense_categories`: `id` (UUID PK), `organization_id` (FK), `name`, `is_active` (Boolean), `created_at`, `updated_at`.
   - `monthly_expense_entries`: `id` (UUID PK), `outlet_id` (FK), `category_id` (FK → `expense_categories.id`), `month` (`Date`), `amount` (`Decimal(12,2)`), `notes` (nullable), `created_by_id`, `updated_by_id`, `created_at`, `updated_at`.
   - Unique: `(outlet_id, category_id, month)`.

4. **Crockery Monthly Stock (`crockery_monthly_audits`):**
   - Extend `breakage_items` with `min_stock_level` (`Int?`).
   - `crockery_monthly_audits`: `id` (UUID PK), `outlet_id` (FK), `breakage_item_id` (FK), `month` (`Date`), `opening_stock`, `purchased_qty`, `issued_qty`, `breakage_qty`, `closing_stock`, `is_completed` (Boolean), `updated_by_id`, `updated_at`.
   - Unique: `(outlet_id, breakage_item_id, month)`.

