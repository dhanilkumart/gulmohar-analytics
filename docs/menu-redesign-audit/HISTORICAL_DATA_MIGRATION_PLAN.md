# Historical Data Migration Plan (Revised)

1. **Backup:** Run `pg_dump` before any schema or menu-master change.
2. **Schema Migration:** Additive Prisma migration (`Dish` table + new nullable columns on `Product` and `SalesOrderItem`).
3. **Menu/Category/Dish Import:** Inside a transaction, clear `outlet_product_settings` (`1` row) and replace the `5` placeholder `Product` rows with the reconciled `Category`, `Dish`, and `Product` (including separate variant rows for `Regular`/`Cheesy` and `Dry`/`Gravy`). `recipe_items` (`0`), `wastage_records` (`0`), and `product_material_costs` (`0`) have zero dependent rows.
4. **Cost Import:** Insert `ProductMaterialCost` rows for exact matches + the 20 user-approved mappings; leave uncosted items with no row (`null`).
5. **Historical Order-Item Mapping:** Map `sales_order_items` only for **Safe Exact Matches**; leave **Ambiguous** (e.g., bare `Gobi Manchurian`) and **Unmatched** rows as `productId = NULL`. Never delete or overwrite `sales_order_items` snapshots.
