-- AlterTable
ALTER TABLE "petpooja_consumption_invoices"
ADD COLUMN IF NOT EXISTS "invoice_number" TEXT,
ADD COLUMN IF NOT EXISTS "type" TEXT,
ADD COLUMN IF NOT EXISTS "status" TEXT,
ADD COLUMN IF NOT EXISTS "payment_status" TEXT,
ADD COLUMN IF NOT EXISTS "delivery_charge" DECIMAL(12,2),
ADD COLUMN IF NOT EXISTS "round_off_amount" DECIMAL(12,2),
ADD COLUMN IF NOT EXISTS "raw_created_on" TEXT,
ADD COLUMN IF NOT EXISTS "raw_modified_on" TEXT,
ADD COLUMN IF NOT EXISTS "raw_payload" JSONB;

-- CreateTable
CREATE TABLE IF NOT EXISTS "petpooja_consumption_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "consumption_invoice_id" UUID NOT NULL,
    "line_index" INTEGER NOT NULL,
    "item_id" TEXT,
    "item_name" TEXT,
    "qty" DECIMAL(14,4),
    "unit" TEXT,
    "lbl_unit" TEXT,
    "price" DECIMAL(12,4),
    "weighted_price" DECIMAL(12,4),
    "amount" DECIMAL(12,2),
    "discount" DECIMAL(12,2),
    "tax1_amount" DECIMAL(12,2),
    "tax2_amount" DECIMAL(12,2),
    "tax3_amount" DECIMAL(12,2),
    "tax4_amount" DECIMAL(12,2),
    "hsn_code" TEXT,
    "sap_code" TEXT,
    "category" TEXT,
    "sub_category" TEXT,
    "yield_qty" DECIMAL(14,4),
    "raw_item" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "petpooja_consumption_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "petpooja_consumption_items_consumption_invoice_id_line_index_key" ON "petpooja_consumption_items"("consumption_invoice_id", "line_index");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "petpooja_consumption_items_consumption_invoice_id_idx" ON "petpooja_consumption_items"("consumption_invoice_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "petpooja_consumption_items_item_id_idx" ON "petpooja_consumption_items"("item_id");

-- AddForeignKey
ALTER TABLE "petpooja_consumption_items" ADD CONSTRAINT "petpooja_consumption_items_consumption_invoice_id_fkey" FOREIGN KEY ("consumption_invoice_id") REFERENCES "petpooja_consumption_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
