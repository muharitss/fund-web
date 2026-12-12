-- CreateEnum
CREATE TYPE "ZakatType" AS ENUM ('INCOME', 'MAAL', 'FITRAH');

-- CreateTable
CREATE TABLE "zakat_calculation_configs" (
    "id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gold_price_per_gram" DECIMAL(15,2) NOT NULL,
    "nisab_gold_grams" DECIMAL(10,4) NOT NULL,
    "nisab_income_monthly" DECIMAL(15,2) NOT NULL,
    "nisab_maal" DECIMAL(15,2) NOT NULL,
    "rate_income" DECIMAL(6,5) NOT NULL,
    "rate_maal" DECIMAL(6,5) NOT NULL,
    "fitrah_amount_per_person" DECIMAL(15,2) NOT NULL,
    "fitrah_rice_kg_per_person" DECIMAL(6,3),
    "hijri_year" INTEGER,
    "source_note" TEXT NOT NULL,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zakat_calculation_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zakat_transactions" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "idempotency_key" TEXT,
    "user_id" TEXT,
    "muzakki_name" TEXT NOT NULL,
    "muzakki_email" TEXT,
    "muzakki_phone" TEXT,
    "zakat_type" "ZakatType" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "calculation_snapshot" JSONB NOT NULL,
    "config_id" TEXT NOT NULL,
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zakat_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "zakat_calculation_configs_is_active_idx" ON "zakat_calculation_configs"("is_active");

-- CreateIndex
CREATE INDEX "zakat_calculation_configs_effective_from_idx" ON "zakat_calculation_configs"("effective_from");

-- CreateIndex
CREATE INDEX "zakat_calculation_configs_created_at_idx" ON "zakat_calculation_configs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "zakat_transactions_order_id_key" ON "zakat_transactions"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "zakat_transactions_idempotency_key_key" ON "zakat_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "zakat_transactions_user_id_idx" ON "zakat_transactions"("user_id");

-- CreateIndex
CREATE INDEX "zakat_transactions_status_idx" ON "zakat_transactions"("status");

-- CreateIndex
CREATE INDEX "zakat_transactions_order_id_idx" ON "zakat_transactions"("order_id");

-- CreateIndex
CREATE INDEX "zakat_transactions_zakat_type_idx" ON "zakat_transactions"("zakat_type");

-- CreateIndex
CREATE INDEX "zakat_transactions_created_at_idx" ON "zakat_transactions"("created_at");

-- CreateIndex
CREATE INDEX "zakat_transactions_user_id_status_created_at_idx" ON "zakat_transactions"("user_id", "status", "created_at");

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_zakat_transaction_id_fkey" FOREIGN KEY ("zakat_transaction_id") REFERENCES "zakat_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zakat_calculation_configs" ADD CONSTRAINT "zakat_calculation_configs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zakat_transactions" ADD CONSTRAINT "zakat_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zakat_transactions" ADD CONSTRAINT "zakat_transactions_config_id_fkey" FOREIGN KEY ("config_id") REFERENCES "zakat_calculation_configs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

