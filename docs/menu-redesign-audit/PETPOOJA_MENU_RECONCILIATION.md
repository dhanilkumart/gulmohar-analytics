# Petpooja Menu CSV Reconciliation

**Source:** `Gulmohar Menu(1).csv` (pasted in full).

## 1. Row Counts & Classifications
- **Menu Classification Rules:**
  - `[D]` suffix = **Delivery** (e.g., `Green Salad [D]`, `Short_Code = 1 [d]`, `Category = Salad [d]`).
  - `[T]` suffix = **Takeaway** (e.g., `Green Salad [T]`, `Short_Code = 1 [T]`, `Category = Salad [T]`).
  - `Ds-` prefix = **Day Special** (e.g., `Ds-crispy Fried Cheesy Paneer`, `Ds-amrthsari Thali`). Clean display name strips `Ds-` (e.g., `Amritsari Thali`).
  - Everything else = **Normal** (Dine-In).
- **Pricing Differences:** Delivery (`[D]`) items carry higher prices than Normal/Takeaway (e.g., `Green Salad [D]` = ₹170 vs `Green Salad` / `Green Salad [T]` = ₹130).
- **Short_Code:** Numeric POS code (`1`–`231`, `300`–`581`) with `[d]`/`[T]` suffixes on Delivery/Takeaway rows. Corresponds to `OrderItem.itemcode` in Petpooja `Get Orders` API.
- **Variations (`Variation_group_name = Customisation`):**
  - `French Fries` (`[D]`, Normal, `[T]`): `Price = 0` at parent level; variations `Regular` (₹150 / ₹200) and `Cheesy` (₹185 / ₹240).
  - `Gobi/Paneer/Mushroom Manchurian` & `Chilli Garlic` (`[D]`, Normal, `[T]`): `Price = 0` at parent level; variations `Gravy` and `Dry`.
- **Sap_Code / HSN_Code:** Blank across all rows; `GST% = 5`, `Type = F` (Forward Tax) on Normal/Takeaway rows (blank on `[D]` rows).

