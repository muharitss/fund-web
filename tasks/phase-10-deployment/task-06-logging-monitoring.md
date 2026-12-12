# Task: Logging & Monitoring

## Metadata
- Phase: 10
- Dependensi: phase-10/task-02
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Observabilitas production: log terstruktur, pelacakan error, health check, dan alert untuk kejadian yang berisiko pada uang.

## Ruang Lingkup
- Logger terstruktur seragam.
- Integrasi pelacakan error.
- Endpoint health.
- Alert dan dashboard dasar.

## Di Luar Ruang Lingkup
- APM tingkat lanjut.

## Detail Spesifikasi
- **Logger** (`src/lib/logger.ts`): JSON terstruktur dengan level, `requestId`/`orderId`, modul, durasi. Redaksi otomatis (reuse aturan `redact` dari audit): jangan log password, token, server key, snap token, nomor rekening penuh, isi pesan AI, atau data pribadi donor.
- **Pelacakan error**: pilih layanan (mis. Sentry) dan catat; pastikan data pribadi tidak terkirim (scrub); source map tidak publik. Jika belum ada layanan, siapkan antarmuka dan dokumentasi, bukan klaim terpasang.
- **Health**: `GET /api/health` (liveness: aplikasi hidup) dan `GET /api/health/ready` (cek koneksi DB); tanpa membocorkan versi/konfigurasi; `ready` boleh dilindungi token.
- **Alert minimal**:
  - Webhook Midtrans: signature gagal berulang, hasil `ANOMALY`, tingkat error 5xx.
  - Transaksi `PENDING` melewati ambang tanpa penyelesaian.
  - Kegagalan `verify-finance` (jadwalkan harian; alert jika ada pelanggaran).
  - Error rate dan latensi tinggi; kegagalan job rekonsiliasi.
  - Lonjakan 429 rate limit atau percobaan login gagal.
  - Kegagalan koneksi database.
- **Uptime monitoring** untuk beranda, `/api/health`, dan endpoint webhook (cek ketersediaan, bukan memicu transaksi).
- **Dashboard** ringkas: transaksi PAID/jam, status webhook, error, latensi.
- Retensi log operasional ditetapkan dan dicatat; audit log keuangan terpisah (phase-7/task-11).
- Runbook singkat `docs/runbook.md`: gejala → penyebab umum → tindakan.

## File yang Akan Dibuat/Diubah
- `src/lib/logger.ts`, `src/app/api/health/route.ts`, `src/app/api/health/ready/route.ts`
- `instrumentation.ts` (jika memakai pelacakan error)
- `docs/monitoring.md`, `docs/runbook.md`
- `tests/unit/logger-redact.test.ts`, `tests/integration/health.test.ts`

## Acceptance Criteria
- [ ] Log terstruktur dan tidak memuat data sensitif (teruji).
- [ ] Health endpoint berfungsi tanpa membocorkan konfigurasi.
- [ ] Daftar alert terdokumentasi dengan ambang dan penerima.
- [ ] Runbook tersedia.
- [ ] Lint, typecheck, test lulus.

## Checklist Pengerjaan
- [ ] Baca prd.md, agents.md, dan task dependensi
- [ ] Periksa implementasi yang ada
- [ ] Buat rencana
- [ ] Implementasi
- [ ] Lint
- [ ] Typecheck
- [ ] Test terkait
- [ ] Perbaiki error
- [ ] Laporkan hasil

## Catatan
Pemilihan layanan monitoring dan penerima alert ditetapkan lembaga; jangan menandai alert aktif jika belum dikonfigurasi di layanan sebenarnya.