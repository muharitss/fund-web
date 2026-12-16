-- Pengajuan Laporan Pertanggungjawaban (LPJ) organizer atas pencairan PAID.
CREATE TYPE "OrganizerLPJStatus" AS ENUM (
    'DRAFT',
    'SUBMITTED',
    'APPROVED',
    'REVISION_REQUIRED'
);

CREATE TABLE "organizer_lpj_submissions" (
    "id" TEXT NOT NULL,
    "withdrawal_id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "organizer_id" TEXT NOT NULL,
    "submitted_by_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "realized_amount" DECIMAL(15,2) NOT NULL,
    "distributed_at" TIMESTAMP(3) NOT NULL,
    "recipient_description" TEXT NOT NULL,
    "activity_summary" TEXT NOT NULL,
    "evidence_urls" JSONB NOT NULL,
    "evidence_public_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "OrganizerLPJStatus" NOT NULL DEFAULT 'DRAFT',
    "revision_note" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "distribution_id" TEXT,
    "distribution_report_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_lpj_submissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "organizer_lpj_submissions_distribution_id_key" ON "organizer_lpj_submissions"("distribution_id");
CREATE UNIQUE INDEX "organizer_lpj_submissions_distribution_report_id_key" ON "organizer_lpj_submissions"("distribution_report_id");
CREATE INDEX "organizer_lpj_submissions_withdrawal_id_status_idx" ON "organizer_lpj_submissions"("withdrawal_id", "status");
CREATE INDEX "organizer_lpj_submissions_program_id_status_idx" ON "organizer_lpj_submissions"("program_id", "status");
CREATE INDEX "organizer_lpj_submissions_organizer_id_created_at_idx" ON "organizer_lpj_submissions"("organizer_id", "created_at");
CREATE INDEX "organizer_lpj_submissions_status_created_at_idx" ON "organizer_lpj_submissions"("status", "created_at");

ALTER TABLE "organizer_lpj_submissions"
    ADD CONSTRAINT "organizer_lpj_submissions_withdrawal_id_fkey"
    FOREIGN KEY ("withdrawal_id") REFERENCES "withdrawals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "organizer_lpj_submissions"
    ADD CONSTRAINT "organizer_lpj_submissions_program_id_fkey"
    FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "organizer_lpj_submissions"
    ADD CONSTRAINT "organizer_lpj_submissions_organizer_id_fkey"
    FOREIGN KEY ("organizer_id") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "organizer_lpj_submissions"
    ADD CONSTRAINT "organizer_lpj_submissions_submitted_by_id_fkey"
    FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "organizer_lpj_submissions"
    ADD CONSTRAINT "organizer_lpj_submissions_reviewed_by_id_fkey"
    FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "organizer_lpj_submissions"
    ADD CONSTRAINT "organizer_lpj_submissions_distribution_id_fkey"
    FOREIGN KEY ("distribution_id") REFERENCES "distributions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "organizer_lpj_submissions"
    ADD CONSTRAINT "organizer_lpj_submissions_distribution_report_id_fkey"
    FOREIGN KEY ("distribution_report_id") REFERENCES "distribution_reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;
