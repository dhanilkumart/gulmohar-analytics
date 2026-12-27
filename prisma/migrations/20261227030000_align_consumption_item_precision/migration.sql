-- AlterTable
ALTER TABLE "petpooja_consumption_items"
ALTER COLUMN "price" TYPE DECIMAL(14,6),
ALTER COLUMN "weighted_price" TYPE DECIMAL(14,6),
ALTER COLUMN "amount" TYPE DECIMAL(12,3),
ALTER COLUMN "discount" TYPE DECIMAL(12,3),
ALTER COLUMN "tax1_amount" TYPE DECIMAL(12,3),
ALTER COLUMN "tax2_amount" TYPE DECIMAL(12,3),
ALTER COLUMN "tax3_amount" TYPE DECIMAL(12,3),
ALTER COLUMN "tax4_amount" TYPE DECIMAL(12,3);

-- Restore exact source precision from raw_item where raw_item is present
UPDATE "petpooja_consumption_items"
SET
  "price" = CASE
    WHEN NOT ("raw_item" ? 'price') THEN "price"
    WHEN jsonb_typeof("raw_item"->'price') = 'null' THEN NULL
    ELSE TRIM("raw_item"->>'price')::DECIMAL(14,6)
  END,
  "weighted_price" = CASE
    WHEN NOT ("raw_item" ? 'weighted_price') THEN "weighted_price"
    WHEN jsonb_typeof("raw_item"->'weighted_price') = 'null' THEN NULL
    ELSE TRIM("raw_item"->>'weighted_price')::DECIMAL(14,6)
  END,
  "amount" = CASE
    WHEN NOT ("raw_item" ? 'amount') THEN "amount"
    WHEN jsonb_typeof("raw_item"->'amount') = 'null' THEN NULL
    ELSE TRIM("raw_item"->>'amount')::DECIMAL(12,3)
  END,
  "discount" = CASE
    WHEN NOT ("raw_item" ? 'discount') THEN "discount"
    WHEN jsonb_typeof("raw_item"->'discount') = 'null' THEN NULL
    ELSE TRIM("raw_item"->>'discount')::DECIMAL(12,3)
  END,
  "tax1_amount" = CASE
    WHEN NOT ("raw_item" ? 'tax1_amount') THEN "tax1_amount"
    WHEN jsonb_typeof("raw_item"->'tax1_amount') = 'null' THEN NULL
    ELSE TRIM("raw_item"->>'tax1_amount')::DECIMAL(12,3)
  END,
  "tax2_amount" = CASE
    WHEN NOT ("raw_item" ? 'tax2_amount') THEN "tax2_amount"
    WHEN jsonb_typeof("raw_item"->'tax2_amount') = 'null' THEN NULL
    ELSE TRIM("raw_item"->>'tax2_amount')::DECIMAL(12,3)
  END,
  "tax3_amount" = CASE
    WHEN NOT ("raw_item" ? 'tax3_amount') THEN "tax3_amount"
    WHEN jsonb_typeof("raw_item"->'tax3_amount') = 'null' THEN NULL
    ELSE TRIM("raw_item"->>'tax3_amount')::DECIMAL(12,3)
  END,
  "tax4_amount" = CASE
    WHEN NOT ("raw_item" ? 'tax4_amount') THEN "tax4_amount"
    WHEN jsonb_typeof("raw_item"->'tax4_amount') = 'null' THEN NULL
    ELSE TRIM("raw_item"->>'tax4_amount')::DECIMAL(12,3)
  END
WHERE "raw_item" IS NOT NULL;
