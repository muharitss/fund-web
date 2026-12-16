# Task: Halaman Transparansi Publik Platform

## Metadata
- Phase: 11
- Dependensi: phase-7/task-06, phase-7/task-10
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menyediakan halaman publik `/transparansi` yang menyajikan ringkasan penghimpunan dan penyaluran dana secara terbuka langsung dari data terverifikasi (`FinancialLedger` & `DistributionReport`), dengan pemisahan tegas antara Donasi Umum dan Zakat.

## Ruang Lingkup
- Service agregasi read-only dari `FinancialLedger`, `Donation`, `ZakatTransaction`, dan `DistributionReport` berstatus `PUBLISHED`.
- Halaman mobile-only `/transparansi` (diakses dari sidebar drawer kanan & halaman `/tentang`).
- Breakdown per kategori (`AL_QURAN`, `SEDEKAH`, `WAKAF`, `ZAKAT`) dan daftar laporan penyaluran terbaru.

## Di Luar Ruang Lingkup
- Klaim integrasi mutasi rekening bank real-time.
- Menampilkan data pribadi donatur/muzakki atau detail rekening internal organizer.

## Detail Spesifikasi
**Agregasi & Pemisahan Dana**
- Kartu utama memisahkan dua blok secara jelas:
  1. **Dana Donasi, Sedekah & Wakaf** (`FundType.DONATION`): Total terhimpun `PAID`, total dicairkan/disalurkan, saldo tercatat di platform.
  2. **Dana Zakat** (`FundType.ZAKAT`): Total terhimpun `PAID`, total disalurkan, saldo zakat tercatat.
- Tambahkan keterangan transparan bahwa angka bersumber dari pencatatan transaksi digital internal yang terverifikasi (`PAID`) dan bukan mutasi rekening bank real-time.
- Tampilkan daftar 10 `DistributionReport` `PUBLISHED` terbaru lengkap dengan tautan ke program terkait.
- Tampilkan bagian ringkas legalitas/profil lembaga yang bersumber dari `SiteSetting` (jika belum diisi admin, tampilkan status informatif tanpa mengarang nomor legalitas).

## File yang Akan Dibuat/Diubah
- `src/features/ledger/services/get-public-transparency.ts`
- `src/app/(public)/transparansi/page.tsx`
- `src/components/public/transparency-summary.tsx`
- `src/config/navigation.ts` (tambah tautan di `DRAWER_NAV_ITEMS`, bukan bottom nav)
- `src/app/(public)/tentang/page.tsx` (tautan menuju `/transparansi`)
- `tests/integration/public-transparency.test.ts`

## Acceptance Criteria
- [ ] Dana Zakat dan Dana Donasi ditampilkan terpisah dan cocok dengan `FinancialLedger` + transaksi `PAID`.
- [ ] Tidak ada PII atau data internal sensitif yang terekspos ke publik.
- [ ] Tidak menambah menu kelima pada bottom navigation.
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
Pastikan transaksi `isDemo` ditangani konsisten (atau diberi penanda bila berada di mode demo).
