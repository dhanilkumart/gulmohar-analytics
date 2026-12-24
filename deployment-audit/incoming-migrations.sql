GULMOHAR PRODUCTION MIGRATION SQL AUDIT
Current release: 7862b7e
================================================

================================================
MIGRATION: prisma/migrations/20261128165000_add_petpooja_order_enrichment/migration.sql
================================================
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

================================================
MIGRATION: prisma/migrations/20261201160000_add_menu_cost_management/migration.sql
================================================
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


================================================
MIGRATION: prisma/migrations/20261201171500_add_purchases_consumption_expenses/migration.sql
================================================
-- CreateTable
CREATE TABLE IF NOT EXISTS "purchase_consumption_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "purchase_consumption_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "monthly_purchase_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "outlet_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "monthly_purchase_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "monthly_consumption_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "outlet_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "monthly_consumption_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "expense_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "operating_expense_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "outlet_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "expense_date" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "description" TEXT,
    "reference_no" TEXT,
    "recorded_by_id" UUID,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "operating_expense_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "purchase_consumption_categories_organization_id_name_key" ON "purchase_consumption_categories"("organization_id", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "monthly_purchase_entries_outlet_id_category_id_month_key" ON "monthly_purchase_entries"("outlet_id", "category_id", "month");
CREATE INDEX IF NOT EXISTS "monthly_purchase_entries_outlet_id_month_idx" ON "monthly_purchase_entries"("outlet_id", "month");
CREATE UNIQUE INDEX IF NOT EXISTS "monthly_consumption_entries_outlet_id_category_id_month_key" ON "monthly_consumption_entries"("outlet_id", "category_id", "month");
CREATE INDEX IF NOT EXISTS "monthly_consumption_entries_outlet_id_month_idx" ON "monthly_consumption_entries"("outlet_id", "month");
CREATE UNIQUE INDEX IF NOT EXISTS "expense_categories_organization_id_name_key" ON "expense_categories"("organization_id", "name");
CREATE INDEX IF NOT EXISTS "operating_expense_entries_outlet_id_expense_date_idx" ON "operating_expense_entries"("outlet_id", "expense_date");
CREATE INDEX IF NOT EXISTS "operating_expense_entries_outlet_id_category_id_idx" ON "operating_expense_entries"("outlet_id", "category_id");

-- AddForeignKey
ALTER TABLE "purchase_consumption_categories" ADD CONSTRAINT "purchase_consumption_categories_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "monthly_purchase_entries" ADD CONSTRAINT "monthly_purchase_entries_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "monthly_purchase_entries" ADD CONSTRAINT "monthly_purchase_entries_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "purchase_consumption_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "monthly_purchase_entries" ADD CONSTRAINT "monthly_purchase_entries_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "monthly_purchase_entries" ADD CONSTRAINT "monthly_purchase_entries_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "monthly_consumption_entries" ADD CONSTRAINT "monthly_consumption_entries_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "monthly_consumption_entries" ADD CONSTRAINT "monthly_consumption_entries_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "purchase_consumption_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "monthly_consumption_entries" ADD CONSTRAINT "monthly_consumption_entries_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "monthly_consumption_entries" ADD CONSTRAINT "monthly_consumption_entries_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "operating_expense_entries" ADD CONSTRAINT "operating_expense_entries_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "operating_expense_entries" ADD CONSTRAINT "operating_expense_entries_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "expense_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "operating_expense_entries" ADD CONSTRAINT "operating_expense_entries_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "operating_expense_entries" ADD CONSTRAINT "operating_expense_entries_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;


================================================
MIGRATION: prisma/migrations/20261202014500_add_attendance_records/migration.sql
================================================
-- CreateTable
CREATE TABLE IF NOT EXISTS "attendance_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "outlet_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "attendance_date" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "shift" TEXT,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "attendance_records_outlet_id_employee_id_attendance_date_key" ON "attendance_records"("outlet_id", "employee_id", "attendance_date");
CREATE INDEX IF NOT EXISTS "attendance_records_outlet_id_attendance_date_idx" ON "attendance_records"("outlet_id", "attendance_date");

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;


================================================
MIGRATION: prisma/migrations/20261203021500_add_menu_variant_and_item_ids/migration.sql
================================================
-- AlterTable
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "menu_type" TEXT NOT NULL DEFAULT 'NORMAL',
ADD COLUMN IF NOT EXISTS "variation_name" TEXT,
ADD COLUMN IF NOT EXISTS "petpooja_name" TEXT,
ADD COLUMN IF NOT EXISTS "petpooja_short_code" TEXT;

-- AlterTable
ALTER TABLE "sales_order_items" ADD COLUMN IF NOT EXISTS "petpooja_item_id" TEXT,
ADD COLUMN IF NOT EXISTS "petpooja_item_code" TEXT;


================================================
MIGRATION: prisma/migrations/20261210005000_add_canonical_dishes/migration.sql
================================================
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


================================================
MIGRATION: prisma/migrations/20261210012500_add_wastage_items/migration.sql
================================================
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


================================================
MIGRATION: prisma/migrations/20261211111500_add_daily_purchase_consumption/migration.sql
================================================
-- CreateTable
CREATE TABLE "daily_purchase_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "outlet_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "transaction_date" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_purchase_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "daily_purchase_entries_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "daily_purchase_entries_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "purchase_consumption_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "daily_purchase_entries_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "daily_purchase_entries_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "daily_consumption_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "outlet_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "transaction_date" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_consumption_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "daily_consumption_entries_outlet_id_fkey" FOREIGN KEY ("outlet_id") REFERENCES "outlets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "daily_consumption_entries_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "purchase_consumption_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "daily_consumption_entries_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "daily_consumption_entries_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "daily_purchase_entries_outlet_id_transaction_date_idx" ON "daily_purchase_entries"("outlet_id", "transaction_date");
CREATE INDEX "daily_purchase_entries_outlet_id_category_id_transaction_date_idx" ON "daily_purchase_entries"("outlet_id", "category_id", "transaction_date");
CREATE INDEX "daily_consumption_entries_outlet_id_transaction_date_idx" ON "daily_consumption_entries"("outlet_id", "transaction_date");
CREATE INDEX "daily_consumption_entries_outlet_id_category_id_transaction_date_idx" ON "daily_consumption_entries"("outlet_id", "category_id", "transaction_date");


================================================
MIGRATION: prisma/migrations/20261211114500_drop_obsolete_monthly_purchase_consumption/migration.sql
================================================
-- DropTable
DROP TABLE IF EXISTS "monthly_purchase_entries";
DROP TABLE IF EXISTS "monthly_consumption_entries";


================================================
MIGRATION: prisma/migrations/20261211182000_add_wastage_session/migration.sql
================================================
-- Add session and entry_unit to wastage_records, and wastage_item_id to preparation_logs
ALTER TABLE "wastage_records" ADD COLUMN IF NOT EXISTS "session" TEXT;
ALTER TABLE "wastage_records" ADD COLUMN IF NOT EXISTS "entry_unit" TEXT;
ALTER TABLE "preparation_logs" ADD COLUMN IF NOT EXISTS "wastage_item_id" UUID;

CREATE INDEX IF NOT EXISTS "wastage_records_outlet_id_date_session_idx" ON "wastage_records"("outlet_id", "date", "session");

================================================
MIGRATION: prisma/migrations/20261212180000_add_pl_expense_groups_and_commissions/migration.sql
================================================
-- Extend expense_categories and operating_expense_entries, and add platform_commission_rates
ALTER TABLE "expense_categories" ADD COLUMN IF NOT EXISTS "group" TEXT NOT NULL DEFAULT 'ADMIN_EXPENSE';

ALTER TABLE "operating_expense_entries" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "operating_expense_entries" ADD COLUMN IF NOT EXISTS "external_source" TEXT;
ALTER TABLE "operating_expense_entries" ADD COLUMN IF NOT EXISTS "external_ref_id" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "operating_expense_entries_outlet_id_external_source_external_ref_id_key"
  ON "operating_expense_entries"("outlet_id", "external_source", "external_ref_id");

CREATE TABLE IF NOT EXISTS "platform_commission_rates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "outlet_id" UUID,
  "platform" TEXT NOT NULL,
  "rate_percent" DECIMAL(5,2) NOT NULL,
  "effective_from" DATE NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "platform_commission_rates_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "platform_commission_rates_organization_id_platform_effective_from_idx"
  ON "platform_commission_rates"("organization_id", "platform", "effective_from");

================================================
MIGRATION: prisma/migrations/20261213130000_add_activity_logs/migration.sql
================================================
-- Create activity_logs table
CREATE TABLE IF NOT EXISTS "activity_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "outlet_id" UUID,
  "actor_user_id" UUID NOT NULL,
  "actor_role" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "module" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "before_data" JSONB,
  "after_data" JSONB,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "activity_logs_organization_id_created_at_idx" ON "activity_logs"("organization_id", "created_at");
CREATE INDEX IF NOT EXISTS "activity_logs_outlet_id_created_at_idx" ON "activity_logs"("outlet_id", "created_at");
CREATE INDEX IF NOT EXISTS "activity_logs_actor_user_id_created_at_idx" ON "activity_logs"("actor_user_id", "created_at");
CREATE INDEX IF NOT EXISTS "activity_logs_module_action_idx" ON "activity_logs"("module", "action");

================================================
MIGRATION: prisma/migrations/20261213140000_add_operation_manager_and_staff_roles/migration.sql
================================================
ALTER TYPE "AppRole" ADD VALUE IF NOT EXISTS 'operation_manager';
ALTER TYPE "AppRole" ADD VALUE IF NOT EXISTS 'staff';
