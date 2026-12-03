# Gulmohar Analytics — Client Inputs & Pending Work

## 1. Information and files needed from the client

The aim is to start with the minimum information required. There is no need to prepare detailed purchase invoices, ingredient-level costing, or complex spreadsheets for the first version.

### A. Complete menu list

Please share the latest menu file containing, as far as available:

- Dish/item name
- Category (for example, South Indian, North Indian, Beverages, Desserts)
- Petpooja item code or ID
- Whether the dish is currently active

**Why we need it:** This lets us group sales by category, identify the top and lowest-selling dishes, and identify dishes that have not sold during a selected period.

### B. Dish-wise material cost

Please share the existing dish costing sheet, if available. For each dish, the minimum information is:

- Dish name
- Total material cost to prepare one serving of that dish
- Date from which that cost is applicable

Ingredient-by-ingredient quantities and prices are not required initially. If the cost changes later, the updated cost can be entered with its effective date so historical analysis can retain the earlier cost.

### C. Monthly purchase totals

Initially, we only need the **total purchase amount for each broad category for each month**. Individual items, suppliers, quantities and invoice details are not required in the first version.

Suggested simple categories:

| Purchase category | What it includes |
|---|---|
| Vegetables & fruits | Vegetables, fruits and fresh produce |
| Kitchen groceries & provisions | Rice, flour, pulses, spices, masala items, turmeric, chilli powder, oils, ghee and other cooking ingredients |
| Meat, fish & eggs | Meat, fish, seafood and eggs |
| Dairy & beverages | Milk, curd, paneer and beverage supplies |
| Crockery & kitchen equipment | Plates, glasses, cutlery, utensils and kitchen equipment |
| Other purchases | Packaging, disposables, stationery, cleaning supplies and anything not covered above |

These are proposed starting categories, not a fixed list. The restaurant can combine or rename categories to match how it tracks purchases.

For each month, please provide the total amount spent under each applicable category. If a category had no purchase in a month, it can be left blank or recorded as zero.

**Important:** Purchase totals are for understanding how much was bought. They will be shown separately from estimated material consumption; purchases should not automatically be treated as the cost of dishes sold.

### D. Monthly operating expenses

Initially, we only need monthly totals for broad expense categories. For example:

- Salaries / wages
- Electricity and utilities
- Water
- Laundry and cleaning
- Other operating expenses

A detailed employee-wise or bill-wise breakdown is not required initially. We can add more expense categories in the application when needed.

### E. Crockery and breakage

Please share the existing crockery/stock file, if available. Ideally, it should contain:

- Item name (glass, plate, cup, etc.)
- Current or opening quantity
- Minimum quantity to be maintained, if known
- Store quantity and restaurant quantity, if tracked separately

The monthly process can then record breakages, purchases, quantities issued to the restaurant and closing stock.

### F. Wastage

No complicated historical file is required to start. The application will provide an entry screen for the kitchen team to record:

- Date
- Session (Breakfast, Lunch or Dinner)
- Dish
- Wasted quantity
- Optional reason

The kitchen manager can enter this information as it happens.

---

## 2. What we will provide in the application

The client does not need to create or maintain complex spreadsheets for routine updates. We will provide forms within the application to enter and update the required information.

The application will include:

- Menu and category management.
- Dish-wise material cost entry and updates.
- Monthly purchase entry by category.
- Monthly operating expense entry by category.
- Wastage entry for the kitchen team.
- Monthly crockery stock and breakage audit.
- Last-updated date and user information.
- Indicators showing which monthly information is still pending.

Administrators will be able to add or deactivate purchase and expense categories. This means categories can be adjusted later without requiring a software change.

We will start with category-wise monthly totals. If the restaurant later wants item-wise purchases, supplier details, quantities or invoices, the purchase module can be expanded.

---

## 3. Pending work — based on the audit and meeting

### Phase 1 — Validate and prepare the data foundation

1. Review the existing Product and Category master and reuse it where possible.
2. Import the complete client menu and category mapping.
3. Match Petpooja order items to the menu master.
4. Normalize `[D]` and `[T]` suffixes for grouping the same dish:
   - `[D]` is a strong Delivery indicator.
   - `[T]` is a strong Pick Up / Takeaway indicator.
   - The order-level `order_type` remains authoritative for order channel reporting.
5. Identify unmatched, duplicate or ambiguous menu items.
6. Add effective-dated dish material costs from the client sheet.
7. Ensure the same dish master is reused by sales analytics, costing and wastage.

**Dependency:** Complete menu file and dish-wise material cost sheet.

### Phase 2 — Sales and menu analytics

1. Complete dashboard KPIs for successful sales, AOV and APC.
2. Show complimentary and cancelled orders separately, including counts and recorded values.
3. Add daily, monthly and yearly sales trends.
4. Add tax, discount and payment-mode breakdowns.
5. Add dine-in, delivery and pick-up analysis.
6. Add category-wise order count, quantity and revenue.
7. Add top 10 and lowest 10 selling dishes.
8. Add a separate non-moving dish list for active menu items with zero sales.
9. Add drill-down details when users select a KPI or chart.

**Data notes:**
- APC should clearly disclose that it uses orders with positive pax; the audit found 55,762 orders with positive pax.
- `payment_type = Other` is a large share of records and needs clarification from Petpooja. Do not assume it means UPI.
- The audit found that Petpooja's returned order status does not identify partially cancelled orders. Do not promise partial-cancellation analytics unless another reliable source is found.

### Phase 3 — Monthly purchases and operating expenses

1. Create an administrator-managed purchase category list.
2. Create monthly purchase entries by category.
3. Prevent duplicate entries for the same outlet, category and month; allow authorized edits.
4. Record who created/updated an entry and when.
5. Show missing-month indicators and monthly totals.
6. Create a separate administrator-managed expense category list.
7. Create monthly operating expense entries using the same simple approach.
8. Keep purchases and operating expenses separate.
9. Design the data model so purchase entries can later be expanded with item-level details without replacing the module.

**Dependency:** Client's initial category preferences and monthly totals.

### Phase 4 — Food cost and contribution

1. Calculate estimated dish material consumption using dish quantities and the applicable material cost.
2. Calculate dish-wise and category-wise contribution where the required data exists.
3. Show dishes that do not yet have a material cost.
4. Include complimentary consumption where applicable.
5. Count cancelled-item material consumption only when preparation/consumption is confirmed; do not assume every cancelled item was prepared.
6. Keep purchase value separate from material consumption.

The initial result should be labelled as an estimate and should not be presented as complete net profit.

### Phase 5 — Wastage and crockery/breakage

**Wastage**
1. Review and reuse the existing Wastage module.
2. Ensure the kitchen manager/operator can enter date, session, dish, quantity and optional reason.
3. Link entries to the central menu master.
4. Show quantity and estimated value where material cost is available.
5. Add monthly and session-wise reporting.

**Crockery / breakage**
1. Review and reuse existing BreakageItem and BreakageRecord models and screens.
2. Import the client's crockery master.
3. Add monthly opening, purchased, issued, breakage and closing quantities.
4. Support store and restaurant stock separately if the client file tracks both.
5. Add minimum-stock indicators and monthly audit completion.
6. Show last-updated information and pending audit alerts.

### Phase 6 — Management Attention

Extend the existing Management Attention section with useful alerts such as:

- Purchase details not entered for a month.
- Expense details not entered for a month.
- Dish material cost missing or due for review.
- Crockery audit not completed.
- Stock below minimum level.
- High wastage.
- Non-moving dishes.
- High cancellation levels.
- High-sales / low-contribution dishes, once costing is available.

Alerts should be based on available data and should not imply that missing information is zero.

### Future phase — Manpower analytics

Do not include detailed manpower analytics in the initial implementation.

First confirm whether Petpooja can provide payroll and biometric attendance data. Later, the module can support department-wise staff count, labour cost, working hours and department contribution.

---

## 4. Items to confirm with the client / Petpooja

1. Confirm the menu file is the complete active menu and includes categories and Petpooja item codes.
2. Confirm the dish material cost sheet and when costs were last updated.
3. Confirm the proposed broad purchase categories or provide the categories they already use.
4. Share the crockery master and clarify whether store and restaurant stock are tracked separately.
5. Confirm the meaning of the large `Other` payment category in Petpooja.
6. Confirm whether aggregator orders are recorded as POS or under separate order sources.
7. Ask Petpooja whether Menu API and Payroll / Attendance API access is available.
8. Confirm whether APC should be based only on dine-in orders with positive pax.

---

## 5. Version 1 scope boundaries

To keep the first version practical and avoid overengineering:

- Do not build full purchase order, supplier, invoice or inventory management initially.
- Do not require ingredient-level recipe costing initially.
- Do not build detailed payroll or biometric integration initially.
- Do not treat purchase totals as material consumption.
- Do not calculate complete net profit when required cost data is missing.
- Do not create separate dish lists for sales, costing and wastage.
- Reuse existing pages, APIs, database models and components wherever suitable.
- Implement and verify one module at a time.

**Expected outcome:** A usable restaurant analytics application that combines Petpooja sales data with a small amount of monthly and operational information entered by the client, helping management understand sales, dish/category performance, purchases, food cost, contribution and operational issues. The data-entry modules should be expandable as the client's requirements mature.
