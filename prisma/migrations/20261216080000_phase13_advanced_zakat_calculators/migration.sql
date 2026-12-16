-- Ekspansi enum ZakatType dan parameter nisab/pertanian pada zakat_calculation_configs.
ALTER TYPE "ZakatType" ADD VALUE IF NOT EXISTS 'GOLD_SILVER';
ALTER TYPE "ZakatType" ADD VALUE IF NOT EXISTS 'TRADE';
ALTER TYPE "ZakatType" ADD VALUE IF NOT EXISTS 'INVESTMENT';
ALTER TYPE "ZakatType" ADD VALUE IF NOT EXISTS 'AGRICULTURE';

ALTER TABLE "zakat_calculation_configs"
    ADD COLUMN "silver_price_per_gram" DECIMAL(15,2) NOT NULL DEFAULT 15000,
    ADD COLUMN "nisab_silver_grams" DECIMAL(10,4) NOT NULL DEFAULT 595,
    ADD COLUMN "nisab_agriculture_kg" DECIMAL(10,3) NOT NULL DEFAULT 653,
    ADD COLUMN "agriculture_commodity_price_per_kg" DECIMAL(15,2) NOT NULL DEFAULT 7000,
    ADD COLUMN "rate_agriculture_rain" DECIMAL(6,5) NOT NULL DEFAULT 0.10000,
    ADD COLUMN "rate_agriculture_irrigated" DECIMAL(6,5) NOT NULL DEFAULT 0.05000;
