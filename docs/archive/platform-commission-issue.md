Yes. We can make the explanation much stronger by showing actual Petpooja order examples with the **order ID, date and the fields that are causing the problem**.

These examples are from the November 2026 sales data you shared. They demonstrate why we cannot confidently calculate platform commissions yet.

## **1. Platform identification is inconsistent**

Petpooja does not always store the platform name in the same field.

**Example A – Potafo order**

| Field               | Value       |
| ------------------- | ----------- |
| Date                | 02-Nov-2026 |
| Order ID            | `54491`     |
| Order Type          | Delivery    |
| Sub Order Type      | Delivery    |
| Custom Payment Type | Potafo      |
| Core Total          | ₹313        |
| Discount            | ₹0          |
| Tax                 | ₹0          |
| Total               | ₹313        |

Here, Potafo is identified through `custom_payment_type`, not `sub_order_type`.&#x20;

nov2.txt



**Example B – Zomato order**

In the November 3 data, a Zomato order is identified with:

- Sub Order Type: `Delivery`
- Custom Payment Type: `ZOMATO`
- Discount: ₹46.90
- Tax: ₹0

This means that identifying platforms using only `sub_order_type` will miss Zomato orders.&#x20;

nov3.txt



**Why this matters:** If we don't check both fields consistently, platform sales and commission calculations may be incomplete or incorrectly classified.

## **2. GST information is missing for platform orders**

Here is a clear Zomato example:

| Field                          | Value       |
| ------------------------------ | ----------- |
| Date                           | 01-Nov-2026 |
| Order ID                       | `53982`     |
| Platform                       | Zomato      |
| Order Type                     | Delivery    |
| Sub Order Type                 | Delivery    |
| Custom Payment Type            | ZOMATO      |
| Original Amount (`core_total`) | ₹495        |
| Discount                       | ₹75         |
| GST (`tax_total`)              | ₹0          |
| Final Amount (`total`)         | ₹420        |
| Status                         | Success     |

nov2.txt

The client has told us to calculate Zomato commission at 41% on the final amount after discount, including GST.

But this order has GST as zero in Petpooja. We cannot establish from this record whether platform-collected GST is included in the ₹420 or maintained separately.

For example, 41% of ₹420 is ₹172.20, but that may not be the actual commission if the settlement calculation uses a different GST-inclusive base.

## **3. Potafo has different order and amount combinations**

Consider these examples:

| Date        | Order ID | Sub Order Type | Custom Payment Type | Core Total | Discount | Tax    | Total  |
| ----------- | -------- | -------------- | ------------------- | ---------- | -------- | ------ | ------ |
| 02-Nov-2026 | `54491`  | Delivery       | Potafo              | ₹313       | ₹0       | ₹0     | ₹313   |
| 01-Nov-2026 | `54143`  | Potafo         | Google Pay          | ₹1,779     | ₹0       | ₹91.96 | ₹1,931 |



nov2.txt

nov1(2).txt



The second record is particularly worth checking: it is marked as `Dine In` under `order_type`, `Potafo` under `sub_order_type`, and `Google Pay` under `custom_payment_type`. It also has ₹60 in container charges.

This shows why we should not assume that every occurrence of the word Potafo automatically represents a delivery-platform order.

We need to confirm how these fields are intended to identify the actual sales channel.

## **4. Discounts and final amounts also need careful handling**

Another Zomato example:

| Field           | Value       |
| --------------- | ----------- |
| Date            | 02-Nov-2026 |
| Order ID        | `54447`     |
| Original Amount | ₹495        |
| Discount        | ₹60.96      |
| GST             | ₹0          |
| Final Amount    | ₹434        |
| Status          | Success     |

nov2.txt

The order amount is reduced by a discount, and the final amount is rounded. The client has confirmed that commission should be calculated after discount. However, we still need the platform settlement report to verify the exact amount used by Zomato.

## **5. What we need from the client**

1. A Swiggy settlement example showing the sales amount, GST and commission calculation.
2. A Zomato settlement example showing the same details.
3. Confirmation of whether Potafo commission includes container charges.
4. Confirmation of how cancelled and refunded orders are treated.
5. Clarification of how Potafo orders should be identified when Petpooja shows different order types and payment types.

## **How to explain the decision to the client**

You can say:

"Currently, we have the commission percentages from you, but we don't yet have a reliable way to calculate the actual commission from the Petpooja order data. For example, we found Potafo orders classified in different ways, and Zomato orders where GST is zero in the API response. We also found records where the platform name and payment type don't match in an obvious way.

If we calculate commission directly from these fields, we may show an incorrect expense in the Profit & Loss statement.

So, our proposal is to show delivery and takeaway sales separately, with platform-wise order counts and sales values. We will keep commissions out of the P&L for now and add them once we verify the calculation against actual settlement reports."

**Important:** These examples establish inconsistencies in the records, but they do not prove that Petpooja is missing GST from every platform order. The settlement reports are needed to establish that.