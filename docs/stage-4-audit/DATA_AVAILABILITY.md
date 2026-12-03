# Stage 4 Data Availability

| Data Domain | Required Fields | PostgreSQL Status | Current Coverage | Client Dependency |
|---|---|---|---|---|
| **Sales & Orders** | `orderDate`, `status`, `coreTotal`, `taxTotal`, `discountTotal`, `totalAmount`, `paymentType` | **Available** (`sales_orders`) | `91,607` orders (`2025-01-01`–`2026-11-27`) | Confirm `coreTotal` vs `totalAmount` for Net Sales |
| **Order Items** | `itemName`, `quantity`, `totalAmount`, `productId` | **Available** (`sales_order_items`) | `319,498` rows (`0` mapped to `products` yet) | Menu Master & Petpooja item mapping |
| **Dish Material Cost** | `productId`, `materialCost`, `effectiveFrom` | **Available** (`product_material_costs`) | Schema ready; awaiting client cost sheet | Dish-wise material cost sheet |
| **Actual Consumption** | `categoryId`, `month`, `amount` | **Available** (`monthly_consumption_entries`) | Schema ready; awaiting monthly entries | Monthly consumption amounts |
| **Operating Expenses** | `categoryId`, `expenseDate`, `amount` | **Available** (`operating_expense_entries`) | Schema ready; awaiting entries | Monthly operating expense entries |
| **Manpower / Salary** | `employeeId`, `monthlySalary`, `attendanceDate` | **Available** (`employees`, `attendance_records`) | `0` employees in local DB | Staff list & salary/payroll decision |

