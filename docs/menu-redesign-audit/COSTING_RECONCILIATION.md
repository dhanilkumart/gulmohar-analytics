# Costing & Approved Mapping Reconciliation

**Sources:** `Dashboard details(3).xlsx` (`Costing` worksheet) and `possible-matching-dishes(1).xlsx` (20 approved mappings).

## 1. Costing Sheet Summary
- Contains dish-wise material costs grouped by logical category (`SALAD`, `SOUP`, `MORSEL BITES`, `STARTERS`, `GULMOHAR SPECIALS`, `NORTH MAINCOURSE`, `CHINESE MAINCOURSE`, `SOUTH MAINCOURSE`, `NOODLES`, `SIZZLERS`, `SOUTH INDIAN MEAL`, `NORTH INDIAN MEAL`, `BIRYANI`, `BREADS`, `RICE`, `INTERNATIONAL`, `PASTA`, `HOT BEVERAGES`, `COLD BEVERAGES`, `MOCKTAILS`, `DESSERTS`, `BREAKFAST`, `DOSA`).
- **Missing/NULL Costs:** Items in Petpooja Menu without a confirmed cost (e.g. `Minaral Water`, `Parcel Charge`, `Boost`, `Filter Coffee`, most `Ds-` Day Specials) must store `NULL` (never `0`).

## 2. Approved Mappings (`possible-matching-dishes(1).xlsx`)
All 20 manually verified mappings must be applied at the **sellable menu item / recipe-variant** level:
- **Multi-variant dishes (1 Petpooja parent → 2 Costing recipes):**
  - `French Fries` → `French fries (Regular)` (₹17.46) & `French fries (Cheesy)` (₹39.06)
  - `Gobi Manchurian` → `Gobi Manchurian Dry` (₹22.21) & `Gobi Manchurian (Gravy)` (₹22.21)
  - `Paneer Manchurian` → `Paneer Manchurian  Dry` (₹68.61) & `Paneer Manchurian (Gravy)` (₹68.61)
  - `Mushroom Manchurian` → `Mushroom Manchurian Dry` (₹40.81) & `Mushroom Manchurian (Gravy)` (₹40.81)
  - `Gobi Chilli Garlic` → `Gobi Chilli Garlic  Dry` (₹45.55) & `Gobi Chilli Garlic (Gravy)` (₹45.55)
  - `Paneer Chilli Garlic` → `Paneer Chilli Garlic Dry` (₹73.60) & `Paneer Chilli Garlic (Gravy)` (₹73.60)
  - `Mushroom Chilli Garlic` → `Mushroom Chilli Garlic Dry` (₹45.55) & `Mushroom Chilli Garlic (Gravy)` (₹45.55)
  - `Pappad` → `Roasted Papad (Set)` (₹32.40) & `Masala Papad (Set)` (₹39.50)
- **Single-variant approved mappings:**
  - `Ds-amrthsari Thali` → `Amritsari Thali` (₹205.92)
  - `Missi Rotti` → `Missi Roti` (₹10.72)
  - `Ds-paneer Pasanda` → `Paneer Pasanda**` (₹130.42)
  - `Gobi Manchurian Dry (single)` → `Gobi Manchurian Dry` (₹22.21)

