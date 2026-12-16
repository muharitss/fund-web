-- Perluasan kampanye personal fundraiser peer-to-peer.
ALTER TABLE "fundraiser_referrals"
    ADD COLUMN "custom_title" TEXT,
    ADD COLUMN "personal_story" TEXT,
    ADD COLUMN "personal_target" DECIMAL(15,2),
    ADD COLUMN "is_published" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "moderated_note" TEXT;

CREATE INDEX "fundraiser_referrals_is_published_idx" ON "fundraiser_referrals"("is_published");
