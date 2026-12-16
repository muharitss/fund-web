-- Tambah enum dan tabel program_reports untuk mekanisme aduan program ke moderasi admin.
CREATE TYPE "ProgramReportReason" AS ENUM ('SUSPECTED_FRAUD', 'INACCURATE_INFO', 'STALLED_DISTRIBUTION', 'ALREADY_ENDED', 'OTHER');
CREATE TYPE "ProgramReportStatus" AS ENUM ('OPEN', 'REVIEWED', 'DISMISSED');

CREATE TABLE "program_reports" (
    "id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "reporter_user_id" TEXT,
    "reporter_email" TEXT,
    "reason" "ProgramReportReason" NOT NULL,
    "details" TEXT NOT NULL,
    "status" "ProgramReportStatus" NOT NULL DEFAULT 'OPEN',
    "admin_note" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_reports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "program_reports_program_id_status_idx" ON "program_reports"("program_id", "status");
CREATE INDEX "program_reports_status_created_at_idx" ON "program_reports"("status", "created_at");

ALTER TABLE "program_reports"
    ADD CONSTRAINT "program_reports_program_id_fkey"
    FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_reports"
    ADD CONSTRAINT "program_reports_reporter_user_id_fkey"
    FOREIGN KEY ("reporter_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "program_reports"
    ADD CONSTRAINT "program_reports_reviewed_by_id_fkey"
    FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
