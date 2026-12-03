-- AlterTable
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "menu_type" TEXT NOT NULL DEFAULT 'NORMAL',
ADD COLUMN IF NOT EXISTS "variation_name" TEXT,
ADD COLUMN IF NOT EXISTS "petpooja_name" TEXT,
ADD COLUMN IF NOT EXISTS "petpooja_short_code" TEXT;

-- AlterTable
ALTER TABLE "sales_order_items" ADD COLUMN IF NOT EXISTS "petpooja_item_id" TEXT,
ADD COLUMN IF NOT EXISTS "petpooja_item_code" TEXT;

