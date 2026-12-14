-- Pastikan hanya ada paling banyak satu konfigurasi nisab zakat yang aktif.
CREATE UNIQUE INDEX "zakat_calculation_configs_single_active_idx"
ON "zakat_calculation_configs" ("is_active")
WHERE "is_active" = true;
