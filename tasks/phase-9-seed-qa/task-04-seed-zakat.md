# Task: Seed Zakat

## Metadata
- Phase: 9
- Dependensi: phase-9/task-01, phase-4/task-04
- Estimasi: S
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Seed konfigurasi zakat contoh dan minimal 12 transaksi zakat demo yang terpisah dari donasi.

## Ruang Lingkup
- `ZakatCalculationConfig` contoh.
- Transaksi zakat berbagai jenis dan status.

## Di Luar Ruang Lingkup
- Nilai resmi (diisi lembaga).

## Detail Spesifikasi
- Konfigurasi contoh dengan `sourceNote` yang tegas: "CONTOH DEMO — wajib diganti dengan nilai resmi dari lembaga/sumber rujukan sebelum production". Nilai dipilih wajar tetapi diberi penanda demo; **jangan** diklaim sebagai ketetapan resmi. Seed production tidak boleh menanamkan konfigurasi ini (hanya jalan di dev/staging).
- Minimal 12 transaksi: jenis `INCOME`, `MAAL`, `FITRAH`; nominal konsisten dengan `calculationSnapshot` (dihitung memakai fungsi kalkulator yang sama, bukan angka acak); status `PAID` mayoritas plus `PENDING`, `FAILED`, `EXPIRED`; campuran guest dan user.
- `orderId` berprefix `DEMOZKT-`, `isDemo = true`.
- Untuk `PAID`: ledger `ZAKAT_IN` dengan `fundType = ZAKAT`. Tidak ada efek ke `Program`.
- Idempotent.

## File yang Akan Dibuat/Diubah
- `prisma/seed/zakat-config.ts`, `prisma/seed/zakat-transactions.ts`
- `tests/integration/seed-zakat.test.ts` (nominal sama dengan hasil kalkulator, zakat tidak masuk total program)

## Acceptance Criteria
- [x] Minimal 12 transaksi dengan 3 jenis dan beberapa status.
- [x] Nominal konsisten dengan snapshot dan kalkulator.
- [x] Zakat terpisah dari donasi di ledger dan agregasi.
- [x] Konfigurasi ditandai jelas sebagai contoh.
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
Tidak ada.