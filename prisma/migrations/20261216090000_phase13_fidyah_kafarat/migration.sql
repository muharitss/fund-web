-- Pemisahan dana & transaksi Fidyah dan Kafarat.
ALTER TYPE "FundType" ADD VALUE IF NOT EXISTS 'FIDYAH_KAFARAT';
ALTER TYPE "LedgerEntryType" ADD VALUE IF NOT EXISTS 'FIDYAH_KAFARAT_IN';

CREATE TYPE "FidyahKafaratType" AS ENUM ('FIDYAH', 'KAFARAT');

ALTER TABLE "zakat_calculation_configs"
    ADD COLUMN "fidyah_amount_per_day" DECIMAL(15,2) NOT NULL DEFAULT 45000,
    ADD COLUMN "kafarat_meal_unit_amount" DECIMAL(15,2) NOT NULL DEFAULT 30000;

CREATE TABLE "fidyah_kafarat_transactions" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "idempotency_key" TEXT,
    "user_id" TEXT,
    "payer_name" TEXT NOT NULL,
    "payer_email" TEXT,
    "payer_phone" TEXT,
    "type" "FidyahKafaratType" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "calculation_snapshot" JSONB NOT NULL,
    "config_id" TEXT NOT NULL,
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fidyah_kafarat_transactions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "fidyah_kafarat_transactions_order_id_key" ON "fidyah_kafarat_transactions"("order_id");
CREATE UNIQUE INDEX "fidyah_kafarat_transactions_idempotency_key_key" ON "fidyah_kafarat_transactions"("idempotency_key");
CREATE INDEX "fidyah_kafarat_transactions_user_id_idx" ON "fidyah_kafarat_transactions"("user_id");
CREATE INDEX "fidyah_kafarat_transactions_status_idx" ON "fidyah_kafarat_transactions"("status");
CREATE INDEX "fidyah_kafarat_transactions_order_id_idx" ON "fidyah_kafarat_transactions"("order_id");
CREATE INDEX "fidyah_kafarat_transactions_type_idx" ON "fidyah_kafarat_transactions"("type");
CREATE INDEX "fidyah_kafarat_transactions_created_at_idx" ON "fidyah_kafarat_transactions"("created_at");

ALTER TABLE "fidyah_kafarat_transactions"
    ADD CONSTRAINT "fidyah_kafarat_transactions_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "fidyah_kafarat_transactions"
    ADD CONSTRAINT "fidyah_kafarat_transactions_config_id_fkey"
    FOREIGN KEY ("config_id") REFERENCES "zakat_calculation_configs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payment_transactions" ADD COLUMN "fidyah_transaction_id" TEXT;
CREATE UNIQUE INDEX "payment_transactions_fidyah_transaction_id_key" ON "payment_transactions"("fidyah_transaction_id");

ALTER TABLE "payment_transactions"
    ADD CONSTRAINT "payment_transactions_fidyah_transaction_id_fkey"
    FOREIGN KEY ("fidyah_transaction_id") REFERENCES "fidyah_kafarat_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
