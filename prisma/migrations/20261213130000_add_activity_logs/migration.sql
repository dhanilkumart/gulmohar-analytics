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
