# Food Cost Architecture & November 2026 Audit

> **Scope:** Strictly read-only audit of `prisma/schema.prisma`, `src/lib/analytics/`, `src/lib/petpooja/`, `src/components/dashboard/analytics-kpi-grid.tsx`, and live PostgreSQL (`gulmohar_analytics`) for `2026-11-01` – `2026-11-30`.

## 1. Executive Summary
- **Estimated Contribution** displays `Unavailable — Missing: Food Cost` for November 2026 because [summary.ts](file:///d:/Dhanil/Git%20Repositeries/gulmohar-analytic-dashboard/src/lib/analytics/summary.ts#L39-L53) enforces a strict completeness guard: `foodCost` is set to `null` if any sold line is unmapped (`3` lines) **or** any sold product lacks an effective-dated `product_material_costs` record (`29` of `484` distinct sold products).
- **How Food Cost Actually Works**: `ingredients` (`0` rows) and `recipe_items` (`0` rows) are empty in PostgreSQL. Dish costing is maintained directly as effective-dated snapshots in `product_material_costs` (`655` rows).

## 2. Existing Application Architecture
- **UI**: `src/components/dashboard/analytics-kpi-grid.tsx` (renders `Estimated Contribution` KPI card).
- **Analytics**: `src/lib/analytics/summary.ts` (`getOperationalContributionForRange`), `src/lib/analytics/analytics-kpis.ts`.
- **Petpooja Ingestion**: `src/lib/petpooja/sync.ts`, `src/lib/petpooja/resolver.ts`, `src/lib/petpooja/ingestion-service.ts`.

## 3. Complete Food Cost Data Model & 4. Database Relationships
- `products` (`id`, `product_code`, `name`, `petpooja_short_code`, `default_selling_price`)
- `outlet_product_settings` (`outlet_id`, `product_id`, `petpooja_item_id`)
- `product_material_costs` (`id`, `organization_id`, `product_id`, `material_cost`, `previous_cost`, `effective_from`, `created_at`)
- `ingredients` (`0` rows) and `recipe_items` (`0` rows) — schema exists, currently unused.
- `sales_orders` (`order_date`, `status`) → `sales_order_items` (`product_id`, `quantity`, `total_amount`, `petpooja_item_code`, `petpooja_item_id`).

## 5. Ingredient Cost & 6. Recipe Cost Calculation Workflows
- Both `ingredients` (`0` rows) and `recipe_items` (`0` rows) are unpopulated in PostgreSQL. Dish costs are **not** dynamically computed from purchase prices or recipes.

## 7. Product Material Cost Storage & 8. Historical Costing Rules
- Costs are stored per `product_id` in `product_material_costs` with `effective_from` (`DATE`, no `effective_to` column).
- For any `order_date`, the latest `product_material_costs` row with `effective_from <= order_date` is selected (`ORDER BY effective_from DESC, created_at DESC`).

## 9. Petpooja Sales-to-Product Mapping & 10. Sales-to-Food-Cost Flow
- `PetpoojaResolver` (`src/lib/petpooja/resolver.ts`) matches `sales_order_items.petpooja_item_code` → `products.petpooja_short_code` (normalized, org-scoped, unique match only).
- Matched `product_id` joins to `product_material_costs` (`effective_from <= order_date`), multiplied by `quantity`.

## 11. Estimated Contribution Formula & Implementation
- **Formula** (`src/lib/analytics/summary.ts`): `Estimated Contribution = Net Sales (GST-exclusive, Success only) − Variable Material Cost (Success + Complimentary; Cancelled excluded)`.
- Operating expenses, wastage, and breakage are **not** deducted (`wastageCost = 0`, `breakageCost = 0`).
- `hasIncompleteCosting = unmappedSummary.unmappedItemCount > 0 || productProfitability.some((p) => !p.isCostKnown)`.

## 12. November 2026 Database Audit & 15. Previous RCA Reconciliation
| Metric | Verified Count |
|---|---:|
| Successful order items | 28,863 |
| Complimentary order items | 540 |
| Cancelled order items | 162 |
| Distinct mapped products sold (`Success` + `Complimentary`) | 484 |
| Products with valid effective-dated costs (`<= 2026-11-30`) | 455 |
| Products missing effective-dated costs | **29** |
| Unmapped sales lines (`product_id IS NULL`) | **3** |

All 4 counts from the previous RCA (`484`, `455`, `29`, `3`) are **100% confirmed**.

## 13. Complete 29-Product Audit

| Product UUID | Product Code | Product Name | Category | Success Qty | Comp Qty | Recipe Items | PMC Rows | Classification |
|---|---|---|---|---:|---:|---:|---:|---|
| `50265c96-1c73-4e9c-a4f5-c0ed66684d8b` | `PP-571` | Chilli Oil Wontons | Starters | 26 | 1 | 0 | 0 | Recipe missing; No PMC record |
| `e8998847-15a6-4104-bbe9-d818140c589c` | `PP-580` | Ds- Biscoff Tiramisu Balls | Desserts | 17 | 1 | 0 | 0 | Recipe missing; No PMC record |
| `8adcd486-16ec-4b24-910d-f066b7886c99` | `PP-342` | Ds- Coconut Rice With Paneer Ularthiyadu | South Maincourse | 8 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `47701e0a-f907-4f34-b486-edac9a1ffa57` | `PP-308` | Ds- Kallappam With Mappas | South Maincourse | 32 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `499dd1cf-98da-4a7a-81d5-5e993fda0838` | `PP-581` | Ds- Korean Gochujang Mushroom Gravy | Chinese Maincourse | 5 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `764fd62c-6b2a-4bd3-a0b7-ab24d5c4dd82` | `PP-524` | Ds-aloo Ki Nazakat | Starters | 19 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `d07835d6-7d26-45b8-a896-81ed2aeaca26` | `PP-307` | Ds-bellari Mushroom Chilli | South Maincourse | 64 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `6151f662-a57d-414c-a606-96594da1396d` | `PP-341` | Ds-blueberry Cobbler | Desserts | 3 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `8387f47e-733b-44af-a981-2a9a8d437021` | `PP-340` | Ds-chinese Shashlik | Starters | 2 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `e5360db7-3136-4a5b-8bcb-111313674d47` | `PP-526` | Ds-elaichi Shikhand | Desserts | 11 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `d6807f4c-3e2a-4e06-bf58-8e7bbb6f8805` | `PP-579` | Ds-korean Gochujang Vegetables Gravy | Chinese Maincourse | 11 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `6dfeeace-c978-4a4f-8cc4-40ce01daae33` | `PP-527` | Ds-lotus Biscoff Cheesecake | Desserts | 18 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `bcca4629-42d1-41fa-8ff3-70d10dfb8806` | `PP-310` | Ds-mango Shrikand | Desserts | 76 | 1 | 0 | 0 | Recipe missing; No PMC record |
| `b5c57ef1-1943-49bc-a2ff-1c669d9c451b` | `PP-578` | Ds-mushroom Chilli Wings | Starters | 20 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `c3c6a1a4-704a-4d19-aac3-3f18ac835385` | `PP-525` | Ds-pal Kappa | South Maincourse | 31 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `483977d6-5880-475d-b257-670a6b58d433` | `PP-576` | Kallapam With Chettinadu Curry | South Maincourse | 43 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `2b1f2df5-6c46-4a29-9584-01840752f967` | `PP-312` | Kallappam Single | South Maincourse | 50 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `52bb1a49-1d4e-4acd-a898-b33796487e52` | `PP-42` | Kofta Shyam Savera | North Maincourse | 16 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `f68ab2f0-08d7-4187-91b9-55be4ce1b730` | `PP-42_[d]` | Kofta Shyam Savera [D] | North Maincourse | 2 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `4451a219-92aa-43c5-b3a3-e73beafd7498` | `PP-572` | Molten Cookie &cream | Desserts | 10 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `c9685785-dc07-482f-84b7-0a9e43ba7f97` | `PP-322` | Northindian Meal (parcel) | South Indian Meal | 17 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `df1035a4-b2e3-41da-a894-f38c9c5da049` | `PP-331` | Onion Slice | Starters | 0 | 10 | 0 | 0 | Recipe missing; No PMC record |
| `14945eae-7663-4a21-a40c-8adb6bba5583` | `PP-570` | Paneer Theeyal | South Maincourse | 23 | 1 | 0 | 0 | Recipe missing; No PMC record |
| `b7a55cff-6dc1-4ace-b47e-e772d9ecb1a7` | `PP-315` | Parcel Charge | Breads | 517 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `233d49e1-2fd0-4b93-84b8-951ff93761bf` | `PP-324` | Payasam Of The Day | Desserts | 21 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `951949dc-7b40-40ad-9592-9a3298c96260` | `PP-314` | Southindian Thali  (parcel) | South Indian Meal | 149 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `485dadd0-09ec-47b4-9a73-865e1ae526e1` | `PP-323` | Tayir Vada Single | South Maincourse | 47 | 1 | 0 | 1 | Recipe missing; No PMC record |
| `26ef968e-f3dd-4ece-a867-da207abad691` | `PP-522` | Veg Malai Seekh Kabab | North Maincourse | 31 | 0 | 0 | 0 | Recipe missing; No PMC record |
| `33eb9a30-d01e-4c81-939a-f869540f3c24` | `PP-521` | Veg Patiala | North Maincourse | 16 | 0 | 0 | 0 | Recipe missing; No PMC record |

## 14. Gobi 65 and Paneer Polichadu Mapping Audit
- `Gobi 65 (single)` (`petpooja_item_code = "511"`, `petpooja_item_id = "1320633908"`, `2` lines): `products` has `PP-344` (`Gobi 65 (single)`) with `petpooja_short_code = "344"`, so `511` did not match.
- `Paneer Polichadu (single)` (`petpooja_item_code = "510"`, `petpooja_item_id = "1320632521"`, `1` line): `products` has `PP-343` (`Paneer Pollichadu (single)`) with `petpooja_short_code = "343"`, so `510` did not match.

## 16. Identified Data Gaps, 17. Implementation Issues, 18. Risks & 19. Evidence-Based Findings
- **Data gaps**: `29` sold products have `0` `product_material_costs` rows; `3` November sales lines have `product_id = NULL` (`511`, `510`).
- **Implementation**: No calculation bug—the strict completeness guard in `summary.ts` is working as designed.

## 20. Recommended Next Steps
1. Obtain and insert `product_material_costs` (`effective_from <= 2026-11-01`) for the **29** missing-cost products.
2. Confirm whether `511` (`Gobi 65 (single)`) and `510` (`Paneer Polichadu (single)`) should be mapped to `PP-344` / `PP-343` or added as distinct products.
3. Re-verify `Estimated Contribution` on `/dashboard/analytics` for November 2026.
