-- Tambah tabel program_packages serta kolom snapshot paket pada donations.
CREATE TABLE "program_packages" (
    "id" TEXT NOT NULL,
    "program_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "unit_label" TEXT NOT NULL,
    "unit_amount" DECIMAL(15,2) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_packages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "program_packages_program_id_is_active_sort_order_idx"
    ON "program_packages"("program_id", "is_active", "sort_order");

ALTER TABLE "program_packages"
    ADD CONSTRAINT "program_packages_program_id_fkey"
    FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "donations"
    ADD COLUMN "package_id" TEXT,
    ADD COLUMN "package_quantity" INTEGER,
    ADD COLUMN "package_snapshot" JSONB;

CREATE INDEX "donations_package_id_idx" ON "donations"("package_id");

ALTER TABLE "donations"
    ADD CONSTRAINT "donations_package_id_fkey"
    FOREIGN KEY ("package_id") REFERENCES "program_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
