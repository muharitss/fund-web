# Task: Laporan Keuangan Periodik & Ekspor Lengkap

## Metadata
- Phase: 15
- Dependensi: phase-7/task-03, phase-7/task-06, phase-15/task-01
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menyediakan pusat **Laporan Keuangan Periodik** di `/admin/laporan` (desktop responsif) untuk audit internal bendahara, dengan pemisahan ketat arus kas **Donasi Umum** vs **Zakat** serta dukungan ekspor CSV dan PDF/XLSX.

## Ruang Lingkup
- Service rekapitulasi arus kas bulanan/tahunan/rentang tanggal dari `FinancialLedger`, `Donation`, `ZakatTransaction`, `Withdrawal`, dan `Distribution`.
- Halaman `/admin/laporan` dengan tab **Arus Kas Donasi**, **Arus Kas Zakat**, dan **Rekap per Program / Organizer**.
- Endpoint ekspor laporan `/api/admin/reports/export` (dengan formula injection protection pada CSV/spreadsheet).

## Di Luar Ruang Lingkup
- Penggabungan saldo Zakat dan Donasi dalam satu total kas tanpa pemisahan.

## Detail Spesifikasi
**Komponen Laporan**
- Untuk masing-masing `FundType`:
  - Saldo awal sebelum periode, total masuk (`DONATION_IN` / `ZAKAT_IN`), koreksi (`ADJUSTMENT` / `REFUND_OUT`), pencairan/penyaluran keluar (`WITHDRAWAL_OUT`), dan saldo akhir periode.
- Filter: rentang tanggal (`Asia/Jakarta`), kategori program, dan organizer.
- Keamanan ekspor CSV/XLSX: wajib melakukan escaping nilai yang diawali `=`, `+`, `-`, `@`, tab, atau CR untuk mencegah *CSV formula injection*.
- Catat setiap ekspor laporan ke `AuditLog` (`action: "FINANCE_REPORT_EXPORTED"`).

## File yang Akan Dibuat/Diubah
- `src/lib/validations/admin-report.ts`
- `src/features/ledger/services/get-periodic-finance-report.ts`
- `src/app/admin/laporan/page.tsx`
- `src/app/api/admin/reports/export/route.ts`
- `src/config/admin-navigation.ts`
- `tests/unit/csv-escape.test.ts`
- `tests/integration/admin-finance-report.test.ts`

## Acceptance Criteria
- [ ] Saldo awal + mutasi periode = saldo akhir periode secara eksak (`Decimal`).
- [ ] Donasi dan Zakat selalu tersaji pada ringkasan terpisah.
- [ ] Ekspor dilindungi `FINANCE`/`SUPER_ADMIN` permission dan bebas CSV injection.
- [ ] Lint, typecheck, test terkait lulus.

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
Seluruh perhitungan agregasi waktu harus mengonversi batas tanggal input `Asia/Jakarta` ke rentang UTC sebelum query ke PostgreSQL.
