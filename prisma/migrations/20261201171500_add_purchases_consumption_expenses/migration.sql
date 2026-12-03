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

