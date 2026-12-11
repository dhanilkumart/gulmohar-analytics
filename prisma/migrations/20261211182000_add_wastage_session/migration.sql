-- Add session and entry_unit to wastage_records, and wastage_item_id to preparation_logs
ALTER TABLE "wastage_records" ADD COLUMN IF NOT EXISTS "session" TEXT;
ALTER TABLE "wastage_records" ADD COLUMN IF NOT EXISTS "entry_unit" TEXT;
ALTER TABLE "preparation_logs" ADD COLUMN IF NOT EXISTS "wastage_item_id" UUID;

CREATE INDEX IF NOT EXISTS "wastage_records_outlet_id_date_session_idx" ON "wastage_records"("outlet_id", "date", "session");
