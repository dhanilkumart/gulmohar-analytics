# Open Client & Petpooja Requirements

## 1. Files Required from Client
1. **Menu Master & Category Mapping:** Complete list of active dishes, their categories, and Petpooja item codes/IDs (needed for category-wise sales and zero-selling/non-moving dish detection).
2. **Dish-Wise Material Cost Sheet:** Initial material cost per dish with effective date.
3. **Crockery Master File:** Initial crockery item list, opening stock (store vs. restaurant if applicable), and minimum stock levels.
4. **Initial Purchase & Expense Categories:** Confirmed list of monthly purchase categories (e.g., Kitchen, Crockery, Stationery) and operating expense categories (e.g., Salary, Electricity, Water, Laundry).

## 2. Petpooja Confirmations Required
1. **Payment Mode `"Other"` (65% of orders):** Confirm which payment tenders (e.g., UPI, Swiggy/Zomato online, wallet) map to `"Other"` in Petpooja `Get Orders`.
2. **`order_from`:** Confirm whether third-party aggregators (Swiggy/Zomato) are entered as `"POS"` or separate `order_from` values.
3. **Menu / Payroll APIs:** Confirm whether Petpooja Menu or Payroll/Attendance APIs are available for future phases.

## 3. Business Rules to Confirm
1. **APC (Average Per Cover):** Confirm whether APC should be calculated strictly on Dine-In orders where `no_of_persons > 0`.
2. **Cancelled Prepared Items:** Confirm whether wastage/material consumption for cancelled orders should only be counted when manually logged in Wastage.

