# Task: Paket Donasi Berbasis Unit Dampak

## Metadata
- Phase: 12
- Dependensi: phase-3/task-01, phase-6/task-02, phase-7/task-02
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menambahkan opsi **paket donasi terikat dampak** (misalnya *1 Mushaf = Rp100.000*, *1 Paket Pangan = Rp150.000*, *1 m² Wakaf = Rp500.000*) pada program tertentu agar donatur lebih mudah memahami dampak nyatanya.

## Ruang Lingkup
- Model `ProgramPackage` dan kolom relasi/snapshot pada `Donation`.
- Manajemen paket di form buat/edit program (Organizer & Admin).
- Selector paket + jumlah unit di `/donasi/[programId]` dengan tetap mempertahankan opsi nominal bebas.

## Di Luar Ruang Lingkup
- Manajemen stok gudang/inventori fisik real-time.

## Detail Spesifikasi
**Skema Data (`prisma/schema.prisma`)**
- Model `ProgramPackage`: `id`, `programId`, `title` (mis. "Paket 1 Mushaf"), `description?`, `unitLabel` (mis. "mushaf", "paket", "m²"), `unitAmount Decimal(15,2)`, `sortOrder Int @default(0)`, `isActive Boolean @default(true)`, timestamps.
- Pada `Donation`: tambah `packageId?`, `packageQuantity? Int`, `packageSnapshot? Json` (menyimpan judul & nominal unit saat transaksi dibuat sehingga perubahan harga paket di masa depan tidak mengubah histori transaksi lama).

**Aturan Bisnis & Server Validation**
- Server wajib menghitung ulang `amount = unitAmount * quantity` berdasarkan data `ProgramPackage` yang aktif milik `programId` tersebut — **dilarang mempercayai nominal total dari client**.
- Batas total tetap divalidasi terhadap `DONATION_MIN_AMOUNT` dan `DONATION_MAX_AMOUNT`.
- Jika program tidak memiliki paket aktif, form donasi berjalan seperti standar nominal preset + custom yang sudah ada.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/validations/program-package.ts`
- `src/lib/validations/donation.ts`
- `src/features/donations/services/create-donation.ts`
- `src/components/donation/donation-form.tsx`
- `src/components/program/organizer-program-form.tsx`
- `tests/unit/donation-package-calculation.test.ts`
- `tests/integration/donation-package.test.ts`

## Acceptance Criteria
- [x] Nominal transaksi berbasis paket dihitung di server dari `unitAmount * quantity`.
- [x] Perubahan harga paket tidak memengaruhi record `Donation` yang sudah ada.
- [x] Opsi nominal bebas tetap tersedia dan checkout guest/user tetap mulus.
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
Gunakan aritmetika `Decimal` atau integer rupiah presisi untuk perkalian `unitAmount * quantity`.
