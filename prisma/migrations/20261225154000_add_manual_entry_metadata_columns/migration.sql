-- AlterTable
ALTER TABLE "daily_purchase_entries"
ADD COLUMN IF NOT EXISTS "supplier_name" TEXT;

-- AlterTable
ALTER TABLE "daily_consumption_entries"
ADD COLUMN IF NOT EXISTS "department" TEXT,
ADD COLUMN IF NOT EXISTS "item_name" TEXT;
