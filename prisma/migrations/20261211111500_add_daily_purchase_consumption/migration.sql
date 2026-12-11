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

