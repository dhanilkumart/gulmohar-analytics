-- CreateTable
CREATE TABLE "wastage_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wastage_items_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "wastage_records" ALTER COLUMN "preparation_item_id" DROP NOT NULL;
ALTER TABLE "wastage_records" ADD COLUMN "wastage_item_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "wastage_items_organization_id_name_key" ON "wastage_items"("organization_id", "name");
CREATE INDEX "wastage_records_wastage_item_id_idx" ON "wastage_records"("wastage_item_id");

-- AddForeignKey
ALTER TABLE "wastage_items" ADD CONSTRAINT "wastage_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wastage_records" ADD CONSTRAINT "wastage_records_wastage_item_id_fkey" FOREIGN KEY ("wastage_item_id") REFERENCES "wastage_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

