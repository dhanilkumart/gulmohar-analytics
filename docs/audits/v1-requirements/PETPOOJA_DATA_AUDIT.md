# Petpooja Data Audit (`2025-01-01` to `2026-11-27`)

**Source:** Local PostgreSQL `gulmohar_analytics` (`91,607` `sales_orders`, `319,498` `sales_order_items`).

## 1. Orders by Status & Year

| Year | Status | Orders | Total Sales (₹) | Core Sales (₹) | Taxes (₹) | Discounts (₹) | AOV (₹) |
|---|---|---:|---:|---:|---:|---:|---:|
| 2025 | Success | 7,361 | 4,558,823.00 | 4,421,521.20 | 175,519.30 | 41,216.28 | 619.32 |
| 2025 | Complimentary | 396 | 167,055.00 | 159,213.00 | 7,806.34 | 0.00 | 421.86 |
| 2025 | Cancelled | 34 | 31,619.00 | 30,136.00 | 1,480.66 | 0.00 | 929.97 |
| 2026 | Success | 81,700 | 51,942,102.00 | 50,661,113.03 | 1,999,955.38 | 753,251.25 | 635.77 |
| 2026 | Complimentary | 1,783 | 735,807.00 | 700,804.00 | 34,880.58 | 20.41 | 412.68 |
| 2026 | Cancelled | 333 | 369,855.00 | 357,552.50 | 16,056.80 | 4,066.49 | 1,110.68 |

- **Partially cancelled orders:** Not supported by Petpooja `Get Orders` status (`Success`, `Cancelled`, `Complimentary` only).

## 2. Payments, Order Type, Pax & Staff (`Success` Orders = 89,061)
- **Payment Modes:** `Other` (`58,121` / `₹33.31M`), `Cash` (`22,034` / `₹14.61M`), `Card` (`8,409` / `₹7.93M`), `Due Payment` (`493` / `₹643.2K`), `UPI` (`3`), `Part Payment` (`1`). `30` rows in `sales_order_part_payments` across all statuses.
  - *Reliability note:* `Other` accounts for 65% of orders (likely POS-side UPI/aggregator tender mapping).
- **Order Type & Source:** All `89,061` `Success` orders have `order_from = 'POS'`: `Dine In` (`62,876`), `Delivery` (`25,357`), `Pick Up` (`828`).
- **Pax (`no_of_persons`):** Populated on `89,061` orders; `> 0` on `55,762` orders (`147,272` total pax). `33,299` orders have `0` (primarily Delivery/Pick Up).
- **Staff:** `biller_name` is populated on all `89,061` orders, but `43,032` (48%) use generic `"biller"`. `fa_name` is populated on ~66% of orders.

## 3. Order Items & `[D]` / `[T]` Suffix Analysis (`319,498` rows, `984` distinct names)
- **`[D]` suffix:** `37,782` rows (`37,737` `Delivery` = **99.88%**, `23` `Dine In`, `22` `Pick Up`).
- **`[T]` suffix:** `1,463` rows (`1,444` `Pick Up` = **98.70%**, `18` `Dine In`, `1` `Delivery`).
- **No suffix:** `280,253` rows (`269,010` `Dine In`, `10,824` `Delivery`, `419` `Pick Up`).
- **Conclusion:** `[D]` and `[T]` are Petpooja menu-item naming conventions for Delivery/Takeaway variants of the same base dish. Strip `[D]`/`[T]` when grouping dish-level performance, while using `sales_orders.order_type` as the authoritative channel.
- **Product Mapping:** `0 / 319,498` items are mapped (`product_id IS NULL`). `316,893` have `item_tax_info`; `39,765` have `special_notes`; `0` have `sales_order_item_addons`.

