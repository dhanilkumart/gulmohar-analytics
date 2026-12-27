-- AlterTable
ALTER TABLE "petpooja_purchase_invoices"
ADD COLUMN IF NOT EXISTS "type" TEXT,
ADD COLUMN IF NOT EXISTS "receiver_type" TEXT,
ADD COLUMN IF NOT EXISTS "gst_no" TEXT,
ADD COLUMN IF NOT EXISTS "round_off_amount" DECIMAL(12,3),
ADD COLUMN IF NOT EXISTS "paid_amount" DECIMAL(12,2),
ADD COLUMN IF NOT EXISTS "line_item_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "raw_created_on" TEXT,
ADD COLUMN IF NOT EXISTS "raw_modified_on" TEXT,
ADD COLUMN IF NOT EXISTS "raw_payload" JSONB;

-- CreateTable
CREATE TABLE IF NOT EXISTS "petpooja_purchase_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "purchase_invoice_id" UUID NOT NULL,
    "line_index" INTEGER NOT NULL,
    "item_id" TEXT,
    "item_name" TEXT,
    "qty" DECIMAL(14,4),
    "unit" TEXT,
    "lbl_unit" TEXT,
    "price" DECIMAL(14,6),
    "weighted_price" DECIMAL(14,6),
    "amount" DECIMAL(12,3),
    "discount" DECIMAL(12,3),
    "tax1_amount" DECIMAL(12,3),
    "tax2_amount" DECIMAL(12,3),
    "tax3_amount" DECIMAL(12,3),
    "tax4_amount" DECIMAL(12,3),
    "hsn_code" TEXT,
    "sap_code" TEXT,
    "category" TEXT,
    "yield_qty" DECIMAL(14,4),
    "raw_item" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "petpooja_purchase_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "petpooja_purchase_items_purchase_invoice_id_line_index_key" ON "petpooja_purchase_items"("purchase_invoice_id", "line_index");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "petpooja_purchase_items_purchase_invoice_id_idx" ON "petpooja_purchase_items"("purchase_invoice_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "petpooja_purchase_items_item_id_idx" ON "petpooja_purchase_items"("item_id");

-- AddForeignKey
ALTER TABLE "petpooja_purchase_items" ADD CONSTRAINT "petpooja_purchase_items_purchase_invoice_id_fkey" FOREIGN KEY ("purchase_invoice_id") REFERENCES "petpooja_purchase_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
