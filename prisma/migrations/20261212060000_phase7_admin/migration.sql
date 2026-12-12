-- CreateEnum
CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DistributionReportStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "AIKnowledgeCategory" AS ENUM ('ZAKAT', 'SEDEKAH', 'WAKAF', 'QURAN', 'DONASI', 'APLIKASI', 'LEMBAGA', 'PEMBAYARAN', 'LAINNYA');

-- CreateEnum
CREATE TYPE "AIKnowledgeStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- AlterTable
ALTER TABLE "program_updates"
ADD COLUMN "is_hidden" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "article_categories"
ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "articles"
ADD COLUMN "cover_image_public_id" TEXT,
ADD COLUMN "is_archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "source_note" TEXT;

-- AlterTable
ALTER TABLE "donation_prayers"
ADD COLUMN "rejection_reason" TEXT,
ADD COLUMN "moderated_by_id" TEXT,
ADD COLUMN "moderated_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "withdrawals" (
    "id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "organizer_id" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "purpose" TEXT NOT NULL,
    "bank_name" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "account_holder" TEXT NOT NULL,
    "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "paid_by_id" TEXT,
    "paid_at" TIMESTAMP(3),
    "transfer_reference" TEXT,
    "proof_url" TEXT,
    "proof_storage_key" TEXT,
    "proof_resource_type" TEXT,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "withdrawals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distributions" (
    "id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "withdrawal_id" TEXT,
    "amount" DECIMAL(15,2) NOT NULL,
    "distributed_at" TIMESTAMP(3) NOT NULL,
    "recipient_description" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "fund_type" "FundType" NOT NULL DEFAULT 'DONATION',
    "created_by_id" TEXT NOT NULL,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "distributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distribution_reports" (
    "id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "total_distributed" DECIMAL(15,2) NOT NULL,
    "status" "DistributionReportStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMP(3),
    "attachment_urls" JSONB,
    "revision_of_id" TEXT,
    "revision_note" TEXT,
    "created_by_id" TEXT NOT NULL,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "distribution_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distribution_report_items" (
    "report_id" TEXT NOT NULL,
    "distribution_id" TEXT NOT NULL,

    CONSTRAINT "distribution_report_items_pkey" PRIMARY KEY ("report_id","distribution_id")
);

-- CreateTable
CREATE TABLE "ai_knowledge_base" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" "AIKnowledgeCategory" NOT NULL,
    "source_reference" TEXT,
    "source_url" TEXT,
    "status" "AIKnowledgeStatus" NOT NULL DEFAULT 'DRAFT',
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_knowledge_base_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_faqs" (
    "id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "category" "AIKnowledgeCategory" NOT NULL,
    "source_reference" TEXT,
    "status" "AIKnowledgeStatus" NOT NULL DEFAULT 'DRAFT',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_faqs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "article_categories_sort_order_idx" ON "article_categories"("sort_order");

-- CreateIndex
CREATE INDEX "articles_is_archived_status_published_at_idx" ON "articles"("is_archived", "status", "published_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_type_created_at_idx" ON "audit_logs"("actor_type", "created_at");

-- CreateIndex
CREATE INDEX "withdrawals_program_id_status_idx" ON "withdrawals"("program_id", "status");

-- CreateIndex
CREATE INDEX "withdrawals_organizer_id_status_idx" ON "withdrawals"("organizer_id", "status");

-- CreateIndex
CREATE INDEX "withdrawals_status_created_at_idx" ON "withdrawals"("status", "created_at");

-- CreateIndex
CREATE INDEX "distributions_program_id_distributed_at_idx" ON "distributions"("program_id", "distributed_at");

-- CreateIndex
CREATE INDEX "distributions_withdrawal_id_idx" ON "distributions"("withdrawal_id");

-- CreateIndex
CREATE INDEX "distribution_reports_program_id_status_published_at_idx" ON "distribution_reports"("program_id", "status", "published_at");

-- CreateIndex
CREATE INDEX "distribution_report_items_distribution_id_idx" ON "distribution_report_items"("distribution_id");

-- CreateIndex
CREATE INDEX "ai_knowledge_base_status_category_idx" ON "ai_knowledge_base"("status", "category");

-- CreateIndex
CREATE INDEX "ai_knowledge_base_created_at_idx" ON "ai_knowledge_base"("created_at");

-- CreateIndex
CREATE INDEX "ai_faqs_status_category_sort_order_idx" ON "ai_faqs"("status", "category", "sort_order");

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_paid_by_id_fkey" FOREIGN KEY ("paid_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributions" ADD CONSTRAINT "distributions_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributions" ADD CONSTRAINT "distributions_withdrawal_id_fkey" FOREIGN KEY ("withdrawal_id") REFERENCES "withdrawals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributions" ADD CONSTRAINT "distributions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_reports" ADD CONSTRAINT "distribution_reports_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_reports" ADD CONSTRAINT "distribution_reports_revision_of_id_fkey" FOREIGN KEY ("revision_of_id") REFERENCES "distribution_reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_reports" ADD CONSTRAINT "distribution_reports_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_report_items" ADD CONSTRAINT "distribution_report_items_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "distribution_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_report_items" ADD CONSTRAINT "distribution_report_items_distribution_id_fkey" FOREIGN KEY ("distribution_id") REFERENCES "distributions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_knowledge_base" ADD CONSTRAINT "ai_knowledge_base_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Production DB hardening note (run manually with superuser on production DB):
-- REVOKE UPDATE, DELETE ON TABLE "audit_logs" FROM PUBLIC;
-- REVOKE UPDATE, DELETE ON TABLE "financial_ledgers" FROM PUBLIC;
