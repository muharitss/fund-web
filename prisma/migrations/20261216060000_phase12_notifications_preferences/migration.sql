-- Tambah kategori & actionUrl pada notifications serta tabel notification_preferences.
CREATE TYPE "NotificationCategory" AS ENUM ('TRANSACTION', 'PROGRAM_UPDATE', 'SYSTEM', 'REMINDER');

ALTER TABLE "notifications"
    ADD COLUMN "category" "NotificationCategory" NOT NULL DEFAULT 'SYSTEM',
    ADD COLUMN "action_url" TEXT;

CREATE INDEX "notifications_user_id_category_created_at_idx"
    ON "notifications"("user_id", "category", "created_at");

CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "email_receipt" BOOLEAN NOT NULL DEFAULT true,
    "email_program_update" BOOLEAN NOT NULL DEFAULT true,
    "email_reminder" BOOLEAN NOT NULL DEFAULT true,
    "whatsapp_opt_in" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_preferences_user_id_key"
    ON "notification_preferences"("user_id");

ALTER TABLE "notification_preferences"
    ADD CONSTRAINT "notification_preferences_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
