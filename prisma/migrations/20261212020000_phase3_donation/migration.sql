-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('MIDTRANS');

-- CreateEnum
CREATE TYPE "WebhookEventResult" AS ENUM ('PROCESSED', 'DUPLICATE', 'REJECTED', 'ANOMALY', 'IGNORED');

-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('DONATION_IN', 'ZAKAT_IN', 'REFUND_OUT', 'WITHDRAWAL_OUT', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "FundType" AS ENUM ('DONATION', 'ZAKAT');

-- CreateEnum
CREATE TYPE "AuditActorType" AS ENUM ('USER', 'ADMIN', 'SYSTEM', 'WEBHOOK');

-- CreateTable
CREATE TABLE "donations" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "idempotency_key" TEXT,
    "program_id" TEXT NOT NULL,
    "user_id" TEXT,
    "donor_name" TEXT NOT NULL,
    "donor_email" TEXT,
    "donor_phone" TEXT,
    "on_behalf_of" TEXT,
    "amount" DECIMAL(15,2) NOT NULL,
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT,
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "fundraiser_referral_id" TEXT,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "donations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_transactions" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "provider" "PaymentProvider" NOT NULL DEFAULT 'MIDTRANS',
    "donation_id" TEXT,
    "zakat_transaction_id" TEXT,
    "gross_amount" DECIMAL(15,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'IDR',
    "snap_token" TEXT,
    "redirect_url" TEXT,
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDING',
    "payment_type" TEXT,
    "provider_transaction_id" TEXT,
    "expires_at" TIMESTAMP(3),
    "raw_response" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_webhook_events" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "transaction_status" TEXT NOT NULL,
    "provider_transaction_id" TEXT,
    "status_code" TEXT,
    "dedupe_key" TEXT,
    "payload" JSONB NOT NULL,
    "signature_valid" BOOLEAN NOT NULL,
    "result" "WebhookEventResult" NOT NULL,
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_ledgers" (
    "id" TEXT NOT NULL,
    "entry_type" "LedgerEntryType" NOT NULL,
    "fund_type" "FundType" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "program_id" TEXT,
    "reference_type" TEXT NOT NULL,
    "reference_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_ledgers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_type" "AuditActorType" NOT NULL,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "donations_order_id_key" ON "donations"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "donations_idempotency_key_key" ON "donations"("idempotency_key");

-- CreateIndex
CREATE INDEX "donations_program_id_idx" ON "donations"("program_id");

-- CreateIndex
CREATE INDEX "donations_user_id_idx" ON "donations"("user_id");

-- CreateIndex
CREATE INDEX "donations_status_idx" ON "donations"("status");

-- CreateIndex
CREATE INDEX "donations_order_id_idx" ON "donations"("order_id");

-- CreateIndex
CREATE INDEX "donations_created_at_idx" ON "donations"("created_at");

-- CreateIndex
CREATE INDEX "donations_user_id_status_created_at_idx" ON "donations"("user_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_order_id_key" ON "payment_transactions"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_donation_id_key" ON "payment_transactions"("donation_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_zakat_transaction_id_key" ON "payment_transactions"("zakat_transaction_id");

-- CreateIndex
CREATE INDEX "payment_transactions_order_id_idx" ON "payment_transactions"("order_id");

-- CreateIndex
CREATE INDEX "payment_transactions_status_idx" ON "payment_transactions"("status");

-- CreateIndex
CREATE INDEX "payment_transactions_created_at_idx" ON "payment_transactions"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payment_webhook_events_dedupe_key_key" ON "payment_webhook_events"("dedupe_key");

-- CreateIndex
CREATE INDEX "payment_webhook_events_order_id_idx" ON "payment_webhook_events"("order_id");

-- CreateIndex
CREATE INDEX "payment_webhook_events_created_at_idx" ON "payment_webhook_events"("created_at");

-- CreateIndex
CREATE INDEX "financial_ledgers_fund_type_entry_type_idx" ON "financial_ledgers"("fund_type", "entry_type");

-- CreateIndex
CREATE INDEX "financial_ledgers_program_id_idx" ON "financial_ledgers"("program_id");

-- CreateIndex
CREATE INDEX "financial_ledgers_reference_type_reference_id_idx" ON "financial_ledgers"("reference_type", "reference_id");

-- CreateIndex
CREATE INDEX "financial_ledgers_created_at_idx" ON "financial_ledgers"("created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "donation_prayers_donation_id_key" ON "donation_prayers"("donation_id");

-- AddForeignKey
ALTER TABLE "donation_prayers" ADD CONSTRAINT "donation_prayers_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

