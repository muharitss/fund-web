# Task: Seed Fundraisers, Withdrawals, Distributions

## Metadata
- Phase: 9
- Dependensi: phase-9/task-03, phase-7/task-05, phase-7/task-06
- Estimasi: M
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Seed aplikasi fundraiser, pencairan, penyaluran, dan minimal 5 laporan penyaluran yang konsisten dengan ledger.

## Ruang Lingkup
- Aplikasi fundraiser dan referral.
- Pencairan dengan berbagai status.
- Penyaluran dan laporan.

## Di Luar Ruang Lingkup
- Transfer uang nyata (tidak ada).

## Detail Spesifikasi
- Fundraiser: aplikasi (`APPROVED` untuk 3, `PENDING` dan `REJECTED` masing-masing 1), `FundraiserReferral` per program, atribusi pada donasi `PAID` yang ada. Total atribusi ≤ donasi `PAID`.
- Withdrawals demo: status `PENDING`, `APPROVED`, `REJECTED`, `PAID`, `CANCELLED` (≥ 1 masing-masing bila saldo memungkinkan). Nominal ≤ saldo tersedia program saat dibuat (dihitung dengan `get-available-balance`). Rekening **fiktif** yang jelas demo (nama bank contoh, nomor tidak valid secara format). Tanpa bukti transfer nyata; tandai `isDemo`.
- Withdrawal `PAID` menghasilkan ledger `WITHDRAWAL_OUT`.
- Distributions: Σ penyaluran program ≤ Σ pencairan `PAID` program itu.
- Minimal 5 `DistributionReport` (`PUBLISHED` mayoritas, 1 `DRAFT`), `totalDistributed` dihitung dari penyaluran, ditandai demo, periode valid.
- Idempotent dengan kunci deterministik.

## File yang Akan Dibuat/Diubah
- `prisma/seed/fundraisers.ts`, `prisma/seed/withdrawals.ts`, `prisma/seed/distributions.ts`
- `tests/integration/seed-finance-flow.test.ts` (batas saldo, batas penyaluran, atribusi)

## Acceptance Criteria
- [x] Minimal 5 laporan penyaluran, 4 status pencairan terwakili.
- [x] Pencairan tidak melebihi saldo tersedia; penyaluran tidak melebihi pencairan `PAID`.
- [x] Atribusi tidak melebihi donasi `PAID`.
- [x] Semua data berlabel demo, rekening fiktif.
- [x] Lint, typecheck, test lulus (eksekusi DB langsung menunggu PostgreSQL lokal).

## Checklist Pengerjaan
- [x] Baca prd.md, agents.md, dan task dependensi
- [x] Periksa implementasi yang ada
- [x] Buat rencana
- [x] Implementasi
- [x] Lint
- [x] Typecheck
- [x] Test terkait
- [x] Perbaiki error
- [x] Laporkan hasil

## Catatan
Urutan seed penting: donasi → pencairan → penyaluran → laporan.