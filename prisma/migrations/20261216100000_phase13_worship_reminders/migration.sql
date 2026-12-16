-- Pengingat haul zakat dan sedekah rutin tanpa auto-debit.
CREATE TYPE "WorshipReminderType" AS ENUM ('SEDEKAH_ROUTINE', 'ZAKAT_HAUL');
CREATE TYPE "WorshipReminderFrequency" AS ENUM ('DAILY', 'WEEKLY_FRIDAY', 'MONTHLY', 'YEARLY');

CREATE TABLE "worship_reminders" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "WorshipReminderType" NOT NULL,
    "title" TEXT,
    "program_id" TEXT,
    "suggested_amount" DECIMAL(15,2),
    "frequency" "WorshipReminderFrequency" NOT NULL,
    "next_run_at" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_notified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "worship_reminders_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "worship_reminders_user_id_is_active_idx" ON "worship_reminders"("user_id", "is_active");
CREATE INDEX "worship_reminders_is_active_next_run_at_idx" ON "worship_reminders"("is_active", "next_run_at");

ALTER TABLE "worship_reminders"
    ADD CONSTRAINT "worship_reminders_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "worship_reminders"
    ADD CONSTRAINT "worship_reminders_program_id_fkey"
    FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
