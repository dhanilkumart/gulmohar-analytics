# Petpooja Sync — Database Structure Reference

## 1. Purpose

This document records the database structure used by Gulmohar Analytics for Petpooja synchronization.

It covers:
- Sales Orders
- Purchase Invoices
- Consumption Invoices

**Database:** `gulmohar_analytics`  
**Outlet:** KOZ-001  
**Database:** PostgreSQL  
**ORM:** Prisma

This reference is intended for future database audits, synchronization troubleshooting, and reporting.

---

## 2. Sales Orders

**Prisma model:** `SalesOrder`  
**Database table:** `sales_orders`

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| outlet_id | UUID | Outlet reference |
| petpooja_order_id | String | Petpooja order identifier |
| order_date | DATE | Business order date |
| ordered_at | TIMESTAMPTZ | Order timestamp |
| order_type | String | DineIn, Delivery, Takeaway |
| sub_order_type | String? | Optional subtype |
| order_from | String? | POS, Zomato, Swiggy |
| status | String | Success or Cancelled |
| total_amount | DECIMAL(12,2) | Order total |
| core_total | DECIMAL(12,2) | Core amount |
| tax_total | DECIMAL(12,2) | Tax |
| discount_total | DECIMAL(12,2) | Discount |
| payment_type | String? | Payment type |
| financial_status | String | Financial reconciliation status |
| matching_status | String | Matching status |
| created_at | TIMESTAMPTZ | Record creation time |

**Important constraints:**
- Unique: `(outlet_id, petpooja_order_id)`
- Index: `(outlet_id, order_date)`

**Related tables:**
- `sales_order_items`
- `sales_order_part_payments`

Sales items also have related add-ons through `sales_order_item_addons`.

**Date column for auditing:** `order_date`

---

## 3. Purchase Invoices

**Prisma model:** `PetpoojaPurchaseInvoice`  
**Database table:** `petpooja_purchase_invoices`

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| organization_id | UUID | Organization reference |
| outlet_id | UUID | Outlet reference |
| purchase_id | String | Petpooja purchase identifier |
| mrn_no | String? | MRN number |
| invoice_number | String? | Invoice number |
| invoice_date | DATE? | Invoice date |
| supplier_name | String? | Supplier |
| supplier_id | String? | Supplier identifier |
| status | String? | Invoice status |
| payment_status | String? | Payment status |
| subtotal | DECIMAL(12,2) | Subtotal |
| tax | DECIMAL(12,2) | Tax |
| discount | DECIMAL(12,2) | Discount |
| delivery_charge | DECIMAL(12,2) | Delivery charge |
| total | DECIMAL(12,2) | Invoice total |
| synced_at | TIMESTAMPTZ | Last sync timestamp |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Update timestamp |

**Important constraints:**
- Unique: `(outlet_id, purchase_id)`
- Index: `(outlet_id, invoice_date)`

**Date column for auditing:** `invoice_date`

---

## 4. Consumption Invoices

**Prisma model:** `PetpoojaConsumptionInvoice`  
**Database table:** `petpooja_consumption_invoices`

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| organization_id | UUID | Organization reference |
| outlet_id | UUID | Outlet reference |
| consumption_invoice_id | String | Petpooja consumption invoice identifier |
| mrn_no | String? | MRN number |
| invoice_date | DATE? | Invoice date |
| sender | String? | Sender |
| receiver | String? | Receiver |
| department | String? | Department |
| subtotal | DECIMAL(12,2) | Subtotal |
| tax | DECIMAL(12,2) | Tax |
| discount | DECIMAL(12,2) | Discount |
| invoice_total | DECIMAL(12,2) | Invoice total |
| paid_amount | DECIMAL(12,2) | Paid amount |
| balance | DECIMAL(12,2) | Balance |
| line_item_count | INTEGER | Number of line items |
| synced_at | TIMESTAMPTZ | Last sync timestamp |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Update timestamp |

**Important constraints:**
- Unique: `(outlet_id, consumption_invoice_id)`
- Index: `(outlet_id, invoice_date)`
- Index: `(outlet_id, department)`

**Date column for auditing:** `invoice_date`

---

## 5. Date Coverage Audit Rules

For daily coverage checks, use the following date columns:

| Dataset | Database table | Date column |
|---|---|---|
| Sales | sales_orders | order_date |
| Purchases | petpooja_purchase_invoices | invoice_date |
| Consumption | petpooja_consumption_invoices | invoice_date |

Always filter by the correct `outlet_id`.

For the historical coverage audit:

- Start date: `2026-11-01`
- End date: `2026-12-24`
- Timezone: `Asia/Kolkata`
- Date range: Inclusive

Important:
- Purchase and Consumption invoice dates are nullable.
- Report records with null invoice dates separately.
- Do not interpret a zero-record date as a confirmed sync failure without checking the Petpooja source.
- Database record counts confirm stored coverage, not necessarily completeness against the source API.

---

## 6. Duplicate Prevention

The database enforces these unique constraints:

- Sales: `(outlet_id, petpooja_order_id)`
- Purchases: `(outlet_id, purchase_id)`
- Consumption: `(outlet_id, consumption_invoice_id)`

Historical synchronization should use the existing upsert logic rather than inserting duplicate records.

---

## 7. Reference and Maintenance

This document describes the relevant schema captured from `prisma/schema.prisma`.

If the Prisma models change, update this document accordingly.

**Source of truth:** `prisma/schema.prisma`

Do not use this document as a replacement for the actual database schema when performing migrations or structural changes.
