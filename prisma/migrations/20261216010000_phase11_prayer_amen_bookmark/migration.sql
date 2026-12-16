-- Tambah amen_count pada donation_prayers serta tabel prayer_amens dan program_bookmarks.
ALTER TABLE "donation_prayers" ADD COLUMN "amen_count" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "prayer_amens" (
    "id" TEXT NOT NULL,
    "prayer_id" TEXT NOT NULL,
    "user_id" TEXT,
    "visitor_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prayer_amens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prayer_amens_prayer_id_user_id_key" ON "prayer_amens"("prayer_id", "user_id");
CREATE UNIQUE INDEX "prayer_amens_prayer_id_visitor_hash_key" ON "prayer_amens"("prayer_id", "visitor_hash");
CREATE INDEX "prayer_amens_prayer_id_idx" ON "prayer_amens"("prayer_id");

ALTER TABLE "prayer_amens"
    ADD CONSTRAINT "prayer_amens_prayer_id_fkey"
    FOREIGN KEY ("prayer_id") REFERENCES "donation_prayers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prayer_amens"
    ADD CONSTRAINT "prayer_amens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "program_bookmarks" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_bookmarks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "program_bookmarks_user_id_program_id_key" ON "program_bookmarks"("user_id", "program_id");
CREATE INDEX "program_bookmarks_user_id_created_at_idx" ON "program_bookmarks"("user_id", "created_at");

ALTER TABLE "program_bookmarks"
    ADD CONSTRAINT "program_bookmarks_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_bookmarks"
    ADD CONSTRAINT "program_bookmarks_program_id_fkey"
    FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
