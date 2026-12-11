-- CreateTable
CREATE TABLE "canonical_dishes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "canonical_dishes_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "products" ADD COLUMN "canonical_dish_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "canonical_dishes_organization_id_name_key" ON "canonical_dishes"("organization_id", "name");

-- CreateIndex
CREATE INDEX "products_organization_id_canonical_dish_id_idx" ON "products"("organization_id", "canonical_dish_id");

-- AddForeignKey
ALTER TABLE "canonical_dishes" ADD CONSTRAINT "canonical_dishes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_canonical_dish_id_fkey" FOREIGN KEY ("canonical_dish_id") REFERENCES "canonical_dishes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

