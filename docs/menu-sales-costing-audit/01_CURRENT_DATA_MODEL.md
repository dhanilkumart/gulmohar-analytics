# 01 — Current Data Model

> **Audit Scope:** Read-only inspection of `prisma/schema.prisma`, `src/lib/petpooja/`, `src/lib/analytics/`, and PostgreSQL (`Ashirvad Gulmohar Restaurant`).

## 1. Core Schema & Relationships

| Table | Primary Key | Key Columns | Relationships |
|---|---|---|---|
| `products` | `id` (UUID) | `organization_id`, `category_id`, `product_code` (unique per org), `name`, `default_selling_price`, `food_cost`, `menu_type`, `variation_name`, `petpooja_name`, `petpooja_short_code`, `is_active` | Belongs to `organizations`, `categories`; has many `outlet_product_settings`, `product_material_costs`, `recipe_items`, `sales_order_items` |
| `outlet_product_settings` | `id` (UUID) | `outlet_id`, `product_id`, `petpooja_item_id` (unique per outlet) | Links `products` ↔ `outlets` |
| `product_material_costs` | `id` (UUID) | `organization_id`, `product_id`, `material_cost`, `previous_cost`, `effective_from` (DATE), `created_at` | Effective-dated dish cost history per `products.id` |
| `sales_orders` | `id` (UUID) | `outlet_id`, `petpooja_order_id`, `order_date` (DATE), `order_type`, `core_total`, `tax_total`, `discount_total`, `round_off`, `total_amount`, `status`, `matching_status` | Belongs to `outlets`; has many `sales_order_items`, `sales_order_part_payments` |
| `sales_order_items` | `id` (UUID) | `sales_order_id`, `product_id` (nullable), `item_name`, `quantity`, `unit_price`, `total_amount`, `item_tax`, `item_discount`, `item_tax_info` (JSONB), `petpooja_item_id`, `petpooja_item_code` | Belongs to `sales_orders`, optionally `products`; has many `sales_order_item_addons` |

## 2. Product & Petpooja Identity

1. **Menu Product Identity**: `products.id` (UUID) is the canonical primary key; `products.product_code` (e.g., `PP-215`, `PP-127_[d]`) is unique per organization.
2. **Petpooja Item Identity**:
   - `outlet_product_settings.petpooja_item_id` is intended to store Petpooja's numeric `itemid` per outlet.
   - `products.petpooja_short_code` stores Petpooja's short code (e.g., `215`, `127 [d]`).
3. **Parent / Variant Representation**:
   - **No formal parent/child table or self-referencing foreign key exists** in `products`.
   - Variants (e.g., Regular/Cheesy, Dry/Gravy) and order-type channels (`[D]` Delivery, `[T]` Takeaway) are stored as **independent `products` rows** distinguished by `name`, `product_code`, `petpooja_short_code`, `menu_type`, and `variation_name`.

## 3. Sales-Item-to-Product Matching (`src/lib/petpooja/resolver.ts`)

From `src/lib/petpooja/resolver.ts` (lines 72–76):
- **Priority 1**: `OutletProductSetting.petpoojaItemId` for the resolved outlet (case-insensitive, trimmed).
- **Priority 2**: `Product.productCode` within the outlet's organization (trimmed).
- **Priority 3 (Fallback)**: Saves `sales_order_items.product_id = NULL` (`matchMethod: "unmatched"`) without crashing or guessing.
- **Current Gap**: Because `0 / 696` `outlet_product_settings` rows have `petpooja_item_id` populated, Priority 1 never matches. Priority 2 compares raw Petpooja `itemcode` (e.g. `314`) against `PP-`-prefixed `product_code` (`PP-314`), and 24,226 of 28,863 November lines have `petpooja_item_code = NULL`.

