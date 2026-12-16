-- Tambah kolom ikrar wakaf digital pada tabel donations.
ALTER TABLE "donations"
    ADD COLUMN "wakaf_pledge_text" TEXT,
    ADD COLUMN "wakaf_accepted_at" TIMESTAMP(3);
