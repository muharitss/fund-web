-- Tambah tabel notification_dispatch_logs (idempotensi) dan notification_opt_outs (unsubscribe guest).
CREATE TABLE "notification_dispatch_logs" (
    "id" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_dispatch_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_dispatch_logs_dedupe_key_key"
    ON "notification_dispatch_logs"("dedupe_key");

CREATE INDEX "notification_dispatch_logs_event_type_created_at_idx"
    ON "notification_dispatch_logs"("event_type", "created_at");

CREATE TABLE "notification_opt_outs" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_opt_outs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_opt_outs_email_key"
    ON "notification_opt_outs"("email");
