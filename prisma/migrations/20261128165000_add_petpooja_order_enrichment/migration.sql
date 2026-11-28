-- AlterTable
ALTER TABLE "sales_orders" ADD COLUMN     "biller_name" TEXT,
ADD COLUMN     "cancel_order_description" TEXT,
ADD COLUMN     "container_charges" DECIMAL(12,2),
ADD COLUMN     "custom_payment_type" TEXT,
ADD COLUMN     "delivery_charges" DECIMAL(12,2),
ADD COLUMN     "fa_name" TEXT,
ADD COLUMN     "no_of_persons" INTEGER,
ADD COLUMN     "order_from" TEXT,
ADD COLUMN     "payment_type" TEXT,
ADD COLUMN     "round_off" DECIMAL(10,2),
ADD COLUMN     "service_charge" DECIMAL(12,2),
ADD COLUMN     "sub_order_type" TEXT,
ADD COLUMN     "table_no" TEXT;

-- AlterTable
ALTER TABLE "sales_order_items" ADD COLUMN     "item_tax_info" JSONB,
ADD COLUMN     "special_notes" TEXT;

-- CreateTable
CREATE TABLE "sales_order_part_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sales_order_id" UUID NOT NULL,
    "payment_type" TEXT NOT NULL,
    "custom_payment_type" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "sales_order_part_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_order_item_addons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sales_order_item_id" UUID NOT NULL,
    "petpooja_addon_id" TEXT,
    "group_name" TEXT,
    "name" TEXT NOT NULL,
    "price" DECIMAL(10,2),
    "quantity" DECIMAL(10,3),
    "addon_sap_code" TEXT,

    CONSTRAINT "sales_order_item_addons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sales_order_part_payments_sales_order_id_idx" ON "sales_order_part_payments"("sales_order_id");

-- CreateIndex
CREATE INDEX "sales_order_item_addons_sales_order_item_id_idx" ON "sales_order_item_addons"("sales_order_item_id");

-- AddForeignKey
ALTER TABLE "sales_order_part_payments" ADD CONSTRAINT "sales_order_part_payments_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_order_item_addons" ADD CONSTRAINT "sales_order_item_addons_sales_order_item_id_fkey" FOREIGN KEY ("sales_order_item_id") REFERENCES "sales_order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
