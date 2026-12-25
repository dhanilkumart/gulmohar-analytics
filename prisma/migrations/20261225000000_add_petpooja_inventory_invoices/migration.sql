-- CreateTable
CREATE TABLE "petpooja_purchase_invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "outlet_id" UUID NOT NULL,
    "purchase_id" TEXT NOT NULL,
    "mrn_no" TEXT,
    "invoice_number" TEXT,
    "invoice_date" DATE,
    "supplier_name" TEXT,
    "supplier_id" TEXT,
    "status" TEXT,
    "payment_status" TEXT,
    "subtotal" DECIMAL(12,2),
    "tax" DECIMAL(12,2),
    "discount" DECIMAL(12,2),
    "delivery_charge" DECIMAL(12,2),
    "total" DECIMAL(12,2),
    "synced_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "petpooja_purchase_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "petpooja_consumption_invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "outlet_id" UUID NOT NULL,
    "consumption_invoice_id" TEXT NOT NULL,
    "mrn_no" TEXT,
    "invoice_date" DATE,
    "sender" TEXT,
    "receiver" TEXT,
    "department" TEXT,
    "subtotal" DECIMAL(12,2),
    "tax" DECIMAL(12,2),
    "discount" DECIMAL(12,2),
    "invoice_total" DECIMAL(12,2),
    "paid_amount" DECIMAL(12,2),
    "balance" DECIMAL(12,2),
    "line_item_count" INTEGER NOT NULL DEFAULT 0,
    "synced_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "petpooja_consumption_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "petpooja_purchase_invoices_outlet_id_invoice_date_idx" ON "petpooja_purchase_invoices"("outlet_id", "invoice_date");

-- CreateIndex
CREATE UNIQUE INDEX "petpooja_purchase_invoices_outlet_id_purchase_id_key" ON "petpooja_purchase_invoices"("outlet_id", "purchase_id");

-- CreateIndex
CREATE INDEX "petpooja_consumption_invoices_outlet_id_invoice_date_idx" ON "petpooja_consumption_invoices"("outlet_id", "invoice_date");

-- CreateIndex
CREATE INDEX "petpooja_consumption_invoices_outlet_id_department_idx" ON "petpooja_consumption_invoices"("outlet_id", "department");

-- CreateIndex
CREATE UNIQUE INDEX "petpooja_consumption_invoices_outlet_id_consumption_invoice_id_key" ON "petpooja_consumption_invoices"("outlet_id", "consumption_invoice_id");

-- AddForeignKey
ALTER TABLE "petpooja_purchase_invoices" ADD CONSTRAINT "petpooja_purchase_invoices_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "petpooja_purchase_invoices" ADD CONSTRAINT "petpooja_purchase_invoices_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "petpooja_consumption_invoices" ADD CONSTRAINT "petpooja_consumption_invoices_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "petpooja_consumption_invoices" ADD CONSTRAINT "petpooja_consumption_invoices_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
