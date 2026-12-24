# 09 — Duplicate and Unmatched Petpooja Short-Code Audit

## 1. Summary Counts

- **Duplicate normalized short-code groups**: **21** (`42` product rows)
- **Distinct unmatched `(petpooja_item_code, item_name)` groups (Nov 2026)**: **22** (`156` sales lines)

## 2. `normalizeShortCode()` Review (`src/lib/petpooja/resolver.ts`)

```ts
function normalizeShortCode(code: string | null | undefined): string {
  return (code ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}
```

- **`[D]` and `[T]`**: Preserved (`86 [d]` vs `86 [t]` remain distinct).
- **Spaces**: Collapsing internal whitespace (`\s+` → `" "`) is safe and prevents accidental double-space mismatches.
- **Case**: Lowercasing (`86 [D]` → `86 [d]`) is safe for Petpooja channel suffixes.
- **Punctuation**: Preserved (not stripped), avoiding collisions between hyphenated/suffixed codes.
- **Empty / `NULL`**: Returns `""`, which is skipped by `if (normalizedItemCode)` so empty/null codes never match.

## 3. Manual Correction Needed

1. Review the **21 duplicate short-code groups** (`42` products) in `Duplicate Short Codes` of [09_SHORT_CODE_DUPLICATE_AND_UNMATCHED_AUDIT.xlsx](file:///d:/Dhanil/Git%20Repositeries/gulmohar-analytic-dashboard/docs/menu-sales-costing-audit/09_SHORT_CODE_DUPLICATE_AND_UNMATCHED_AUDIT.xlsx) to confirm whether each pair is a genuine separate variant or a duplicate/mis-coded menu item.
2. Review the **22 unmatched sales code groups** (`156` lines) in `Unmatched Sales Codes` to add or correct `products.petpooja_short_code` where appropriate.

