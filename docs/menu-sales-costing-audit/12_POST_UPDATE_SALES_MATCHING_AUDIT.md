# 12 — Post-Update November 2026 Sales Matching Audit

> **Scope:** Read-only audit of November 1–30, 2026 `sales_orders` and `sales_order_items` (`status = 'Success'`) using the updated `products.petpooja_short_code` values and `PetpoojaResolver`'s normalized short-code matching rule.

## 1. Before vs. After Comparison

| Metric | Before Update | After Update |
|---|---:|---:|
| Total November orders | 8,471 | 8,471 |
| Successful November orders | 8,273 | 8,273 |
| Successful sales line items | 28,863 | 28,863 |
| Lines with non-empty `petpooja_item_code` | 4,637 | 4,637 |
| **Lines matched by normalized short code** | **4,481** | **4,637 (100%)** |
| **Lines with item code still unmatched** | **156** | **0** |
| Duplicate / ambiguous short-code matches | — | **0** |
| Lines without `petpooja_item_code` (`NULL`/empty) | 24,226 | 24,226 |

## 2. Remaining Unmatched Item-Code Groups

- **0** remaining unmatched `(petpooja_item_code, item_name)` groups among lines with `petpooja_item_code` populated.

## 3. Updated Products With Zero Matching November Sales Lines

- **20** of the 42 updated products had `0` matching November 2026 sales lines with `petpooja_item_code` populated (consistent with the 21 menu-only products that had no API `itemcode` in November).

## 4. `Gobi Manchurian Dry (single)` (`512`) Verification

- Confirmed **1** unique product (`e86a7646-0e0f-4713-a01c-30333ff16112`, `Gobi Manchurian Dry (single)`) with `petpooja_short_code = "512"`.

## 5. Conclusion

- Every November 2026 sales line that has a `petpooja_item_code` (`4,637 / 4,637`) now resolves cleanly to a unique product, with **0** unmatched or ambiguous item-code records.
- The only remaining unresolvable lines by short code are the **24,226** historical lines where `petpooja_item_code` is `NULL`/empty.

