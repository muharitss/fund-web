# Task: Zakat Transaction

## Metadata
- Phase: 4
- Dependensi: phase-4/task-01, phase-4/task-02, phase-3/task-05
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Model dan service pembuatan transaksi zakat yang **terpisah** dari donasi, dengan nominal dihitung ulang di server.

## Ruang Lingkup
- Model `ZakatTransaction`.
- Service `createZakatTransaction`.
- Endpoint `POST /api/zakat`.

## Di Luar Ruang Lingkup
- Pembuatan Snap dan webhook zakat (task-04).
- Riwayat (task-05).

## Detail Spesifikasi
**Enum**: `ZakatType { INCOME MAAL FITRAH }`. Status memakai `DonationStatus` yang sama atau enum `PaymentStatus` bersama (pilih satu, catat di laporan, jangan duplikasi tak perlu).

**ZakatTransaction**
- `id`, `orderId` unik (prefix `ZKT-`), `userId?`, `muzakkiName`, `muzakkiEmail?`, `muzakkiPhone?`, `zakatType`, `amount Decimal(15,2)`, `calculationSnapshot Json` (input hitung + parameter konfigurasi yang dipakai + hasil), `configId`, `status`, `paidAt?`, `isAnonymous`, `isDemo`, `idempotencyKey? unik`, timestamps.
- Index: `userId`, `status`, `orderId`, `zakatType`, `createdAt`.
- Tidak terhubung ke `Program.collectedAmount`.

**Alur**
1. Validasi input kalkulator (Zod, skema bersama dengan task-01).
2. Muat konfigurasi aktif; tidak ada → tolak.
3. Hitung ulang nominal di server dengan fungsi kalkulator yang sama.
4. Opsi "bayar nominal berbeda" (mis. menggenapkan ke atas): boleh **lebih besar atau sama** dengan hasil hitung, tidak boleh lebih kecil untuk zakat yang dihitung; batas atas sama seperti donasi. Catat nominal akhir dan nominal hasil hitung terpisah dalam snapshot.
5. Simpan `PENDING` + `orderId` unik; `userId` dari session jika login (guest tetap bisa).
6. Rate limit dan idempotency key seperti `POST /api/donations`.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/app/api/zakat/route.ts`
- `src/features/zakat/services/create-zakat-transaction.ts`
- `tests/integration/create-zakat-transaction.test.ts`

## Acceptance Criteria
- [x] Nominal selalu dihitung ulang di server.
- [x] Nominal lebih kecil dari hasil hitung ditolak.
- [x] Snapshot konfigurasi tersimpan.
- [x] Guest dan user bisa membuat transaksi zakat.
- [x] Idempotency dan rate limit aktif.
- [x] Zakat tidak mengubah agregasi program.
- [x] Lint, typecheck, test lulus.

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
Opsi nominal manual tanpa kalkulator (zakat langsung) ditunda kecuali diputuskan pemilik produk; jangan menambah sendiri.