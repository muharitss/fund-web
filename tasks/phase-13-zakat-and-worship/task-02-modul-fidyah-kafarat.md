# Task: Modul Fidyah & Kafarat

## Metadata
- Phase: 13
- Dependensi: phase-4/task-02, phase-4/task-04
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menyediakan layanan hitung dan bayar **Fidyah** dan **Kafarat** yang terstruktur (terpisah dari Donasi Umum maupun Zakat Mal/Fitrah agar penyalurannya kepada fakir miskin tetap patuh syariah).

## Ruang Lingkup
- Penambahan parameter `fidyahAmountPerDay` dan `kafaratMealUnitAmount` pada `ZakatCalculationConfig` (dikelola admin).
- Pemisahan `FundType.FIDYAH_KAFARAT` (atau sub-klasifikasi tegas pada `FinancialLedger` & transaksi khusus/terpisah).
- Halaman atau mode `/zakat?tab=fidyah` beserta form & checkout Midtrans Snap (guest & user login).
- Riwayat dan tampilan terpisah di admin (`/admin/zakat` atau tab Fidyah & Kafarat).

## Di Luar Ruang Lingkup
- Penetapan hukum fikih personal untuk kasus pelanggaran berat (tambahkan disclaimer seperti `ZAKAT_DISCLAIMER`).

## Detail Spesifikasi
**Aturan Perhitungan**
- **Fidyah:** `jumlahHari * fidyahAmountPerDay` (dengan batas wajar hari mis. 1–365).
- **Kafarat:** Pilihan jumlah penerima makan miskin (mis. 10 atau 60 orang) × `kafaratMealUnitAmount`, atau nominal setara sesuai ketetapan lembaga.
- **Pemisahan Dana:** Catat di `FinancialLedger` dengan `fundType` terpisah agar dana Fidyah/Kafarat hanya disalurkan dalam bentuk pangan/santunan fakir miskin dan tidak bercampur dengan saldo Zakat maupun Donasi Umum.
- Tetap dapat dibayar tanpa login (guest) via Midtrans Snap + webhook SHA-512.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/config/zakat.ts`
- `src/lib/validations/fidyah.ts`
- `src/features/zakat/calculators/fidyah.ts`
- `src/features/zakat/services/create-fidyah-transaction.ts`
- `src/components/zakat/fidyah-tab.tsx`
- `src/app/admin/zakat/konfigurasi/page.tsx`
- `tests/unit/fidyah-calculator.test.ts`
- `tests/integration/fidyah-transaction.test.ts`

## Acceptance Criteria
- [x] Nominal Fidyah/Kafarat dihitung di server dari konfigurasi admin yang aktif.
- [x] Dana Fidyah/Kafarat tercatat terpisah di `FinancialLedger` dan diverifikasi di `verify-invariants.ts`.
- [x] Guest dan user login dapat menunaikan Fidyah/Kafarat dengan aman.
- [x] Lint, typecheck, test terkait lulus.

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
Pastikan skrip `scripts/verify-finance.ts` diperbarui agar memverifikasi juga konsistensi `FundType` baru bila ditambahkan.
