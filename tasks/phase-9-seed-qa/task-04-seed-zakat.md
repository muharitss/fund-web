# Task: Seed Zakat

## Metadata
- Phase: 9
- Dependensi: phase-9/task-01, phase-4/task-04
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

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
- [ ] Minimal 12 transaksi dengan 3 jenis dan beberapa status.
- [ ] Nominal konsisten dengan snapshot dan kalkulator.
- [ ] Zakat terpisah dari donasi di ledger dan agregasi.
- [ ] Konfigurasi ditandai jelas sebagai contoh.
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
Tidak ada.