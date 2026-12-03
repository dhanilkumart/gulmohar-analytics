-- AlterTable
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "notes" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "product_material_costs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "material_cost" DECIMAL(10,2) NOT NULL,
    "previous_cost" DECIMAL(10,2),
    "effective_from" DATE NOT NULL,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_material_costs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "product_material_costs_organization_id_product_id_effective_from_idx" ON "product_material_costs"("organization_id", "product_id", "effective_from");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "outlet_product_settings_outlet_id_petpooja_item_id_key" ON "outlet_product_settings"("outlet_id", "petpooja_item_id");

-- AddForeignKey
ALTER TABLE "product_material_costs" ADD CONSTRAINT "product_material_costs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_material_costs" ADD CONSTRAINT "product_material_costs_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_material_costs" ADD CONSTRAINT "product_material_costs_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

