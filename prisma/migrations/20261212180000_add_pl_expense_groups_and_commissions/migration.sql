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
