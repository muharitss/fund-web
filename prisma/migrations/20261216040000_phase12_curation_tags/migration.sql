-- Tambah kurasi mendesak, urutan hero, serta kampanye tematik (campaign_tags).
ALTER TABLE "programs"
    ADD COLUMN "is_urgent" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "hero_order" INTEGER;

CREATE INDEX "programs_is_urgent_status_idx" ON "programs"("is_urgent", "status");
CREATE INDEX "programs_hero_order_idx" ON "programs"("hero_order");

CREATE TABLE "campaign_tags" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_tags_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "campaign_tags_slug_key" ON "campaign_tags"("slug");
CREATE INDEX "campaign_tags_is_active_sort_order_idx" ON "campaign_tags"("is_active", "sort_order");

CREATE TABLE "program_campaign_tags" (
    "program_id" TEXT NOT NULL,
    "tag_id" TEXT NOT NULL,

    CONSTRAINT "program_campaign_tags_pkey" PRIMARY KEY ("program_id","tag_id")
);

CREATE INDEX "program_campaign_tags_tag_id_idx" ON "program_campaign_tags"("tag_id");

ALTER TABLE "program_campaign_tags"
    ADD CONSTRAINT "program_campaign_tags_program_id_fkey"
    FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_campaign_tags"
    ADD CONSTRAINT "program_campaign_tags_tag_id_fkey"
    FOREIGN KEY ("tag_id") REFERENCES "campaign_tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;
