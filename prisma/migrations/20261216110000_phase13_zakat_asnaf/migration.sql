-- Klasifikasi 8 Asnaf pada penyaluran dana zakat.
CREATE TYPE "ZakatAsnaf" AS ENUM (
    'FAKIR',
    'MISKIN',
    'AMIL',
    'MUALLAF',
    'RIQAB',
    'GHARIMIN',
    'FISABILILLAH',
    'IBNU_SABIL'
);

ALTER TABLE "distributions"
    ADD COLUMN "zakat_asnaf" "ZakatAsnaf",
    ADD COLUMN "beneficiary_count" INTEGER;

CREATE INDEX "distributions_fund_type_zakat_asnaf_idx" ON "distributions"("fund_type", "zakat_asnaf");
