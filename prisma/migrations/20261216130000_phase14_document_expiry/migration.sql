-- Tambah masa berlaku dokumen verifikasi organizer.
ALTER TABLE "verification_documents"
    ADD COLUMN "expires_at" TIMESTAMP(3);

CREATE INDEX "verification_documents_expires_at_idx" ON "verification_documents"("expires_at");
