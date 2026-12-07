Yes, there **is a connection between Petpooja sales and the dish-cost records**. The confusing part is that the application uses multiple IDs for different purposes. The `Petpooja ID` column showing **Not matched** does not necessarily mean the dish itself is not matched to sales.

I checked the Petpooja mapping audit and the November 1 Nei Masala Dosa order export. Let's go through the actual example.

## **1. Why does the Petpooja ID column show "Not matched"?**

There are four different identifiers involved:

| Field                     | Example           | What it identifies                 |
| ------------------------- | ----------------- | ---------------------------------- |
| Petpooja `itemid`         | A long numeric ID | The item in Petpooja               |
| Petpooja `itemcode`       | `215`             | The menu item's short code         |
| Our `Product.productCode` | `PP-215`          | Our internal menu reference        |
| Our `Product.id`          | UUID              | The actual database product record |

The important point is that **Petpooja&#x20;**`itemcode`**&#x20;215 is connected to our product code&#x20;**`PP-215`.

The mapping audit confirms that our resolver tries these methods, in order:

1. Match Petpooja `itemid` with `OutletProductSetting.petpoojaItemId`.
2. Match Petpooja `itemcode` with our `Product.productCode`, including the correct sales channel.
3. Match the exact dish name, channel and variation.

If none gives exactly one match, the sale item remains unmatched. It does not use approximate names or selling prices to guess.&#x20;

PETPOOJA_SALES_PRODUCT_MAPPING_AUDIT.md



**Why the column says Not matched:** The November 1 audit found that `petpoojaItemId` was not populated for the historical sales records or imported menu settings. So the dedicated Petpooja ID field can show Not matched even though the application successfully links the sale using `itemcode`.

This is an important distinction:

**Petpooja ID field**

Not populated

**Sales-to-product mapping**

Working for PP-215

The two statuses describe different things.

The November 1 database audit found 1,303 of 1,305 sales item rows mapped to products — 99.85%.&#x20;

PETPOOJA_SALES_PRODUCT_MAPPING_AUDIT.md



## **2. Actual example: Nei Masala Dosa — November 1, 2026**

I found the November 1 order export for Nei Masala Dosa and analysed its 54 matching order-item rows.

**Nei Masala Dosa — November 1**

# **71**

Successfully sold quantity

# **5**

Complimentary quantity

# **₹10,590**

Successful sales after item discounts, before GST

# **₹42.83**

Dish material cost per piece

51 successful orders containing this dish, plus 1 complimentary order. No cancelled orders in this export.

nei_masala_dosa_nov1_orders.xlsx

### **Sales calculation**

| Description              | Calculation       | Amount         |
| ------------------------ | ----------------- | -------------- |
| Selling price per dish   |                   | ₹150.00        |
| Successful quantity      |                   | 71             |
| Gross item value         | 71 × ₹150         | ₹10,650.00     |
| Item discounts           |                   | −₹60.00        |
| **Net sales before GST** | ₹10,650 − ₹60     | **₹10,590.00** |
| GST on these items       |                   | ₹529.50        |
| Sales including GST      | ₹10,590 + ₹529.50 | ₹11,119.50     |

The ₹60 discount is reflected in the item-level export. This is why the actual sales amount is not simply 71 × ₹150.

### **Dish cost calculation**

The costing record lists Nei Masala Dosa at ₹42.83 per piece, effective from November 1, 2026.&#x20;

Pasted text(20261206-181723).txt



| Description             | Calculation | Amount        |
| ----------------------- | ----------- | ------------- |
| Cost per dish           |             | ₹42.83        |
| Successful quantity     | 71 × ₹42.83 | ₹3,040.93     |
| Complimentary quantity  | 5 × ₹42.83  | ₹214.15       |
| **Total material cost** | 76 × ₹42.83 | **₹3,255.08** |

### **Estimated Contribution calculation**

There are two useful ways to look at this.

**A. Contribution from paid sales before complimentary cost**

₹10,590 − ₹3,040.93 = **₹7,549.07**

**B. Estimated Contribution using our agreed business formula**

Our agreed formula includes material cost for complimentary dishes too, even though they generate no sales revenue.

\\[ 10,590 - 3,255.08 = \boxed{₹7,334.92} \\]

Estimated Contribution — Nei Masala Dosa

# **₹7,334.92**

After material costs for 71 successful and 5 complimentary pieces.

This is not net profit. Staff costs, rent, utilities and other operating expenses have not been deducted.

The complimentary dishes reduced the contribution by ₹214.15 because their material cost still needs to be accounted for.

## **3. How does the application connect the sale to the dish cost?**

Let's follow one actual Nei Masala Dosa sale.

**Step 1 — Petpooja sends the order item**

Example sales item

```
{
  "name": "Nei Masala Dosa",
  "itemid": "<Petpooja item ID>",
  "itemcode": "215",
  "price": "150",
  "quantity": "2"
}
```

**Step 2 — Our application finds the menu product**

**Product master**

- Name: Nei Masala Dosa
- Product code: `PP-215`
- Category: Dosa
- Selling price: ₹150
- Database Product ID: `0a9f46fd-ff07-4bf3-ab71-8d2e14834d6a`

The Petpooja `itemcode` 215 is matched to `PP-215`. The UUID above identifies the database product record.

**Step 3 — The sale record stores the product connection**

**SalesOrderItem**

- Dish name: Nei Masala Dosa
- Quantity: 2
- Selling price: ₹150 each
- `productId`: the Product UUID

**Step 4 — The application retrieves the dish cost**

**ProductMaterialCost**

- `productId`: same Product UUID
- Effective date: 1 November 2026
- Material cost: ₹42.83

**Step 5 — Calculate the item contribution**

- Sales before GST: 2 × ₹150 = ₹300
- Material cost: 2 × ₹42.83 = ₹85.66
- Estimated contribution: **₹214.34**

So the actual relationship is:

`Petpooja itemcode 215` → `Product.productCode PP-215` → `Product.id` → `SalesOrderItem.productId` → `ProductMaterialCost.productId`

**This is the connection between the sales data and dish costing.** The API does not need to send the dish cost. Petpooja provides the sale details, while our application retrieves the cost from its own costing records.

## **4. One important observation about your API example**

The order you pasted has:

```
{
  "order_date": "2026-10-31",
  "status": "Success"
}
```

That is an October 31 order, not November 1.

Also, in your example, the `itemid` is a long numeric identifier and the `itemcode` is a short code. For Nei Masala Dosa, our November 1 export shows `itemcode: 215`. We have not established the actual long Petpooja `itemid` for that dish from the example you pasted.
