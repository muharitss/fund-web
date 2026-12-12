# Task: Form Donasi

## Metadata
- Phase: 3
- Dependensi: phase-2/task-03
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membangun UI form donasi `/donasi/[programId]` beserta validasi bersama (client dan server) dan schema donasi.

## Ruang Lingkup
- Schema `Donation` dan `PaymentTransaction` dasar.
- Form multi-langkah (ringkasan, nominal, identitas, pesan, konfirmasi).
- Skema validasi Zod bersama.

## Di Luar Ruang Lingkup
- Pembuatan order dan Snap (task-02 sampai 04).
- Webhook (task-05).

## Detail Spesifikasi
**Enum**
- `DonationStatus { PENDING PAID FAILED EXPIRED CANCELLED REFUNDED }`

**Donation**
- `id`, `orderId` unik (dibuat di task-02), `programId`, `userId?`, `donorName`, `donorEmail?`, `donorPhone?`, `onBehalfOf?` (atas nama orang lain), `amount Decimal(15,2)`, `isAnonymous`, `message?`, `status DonationStatus @default(PENDING)`, `paidAt?`, `fundraiserReferralId?` (phase-6), `isDemo Boolean @default(false)`, timestamps.
- Index: `programId`, `userId`, `status`, `orderId`, `createdAt`.

**Form**
- Nominal cepat: 10.000, 25.000, 50.000, 100.000, 250.000, 500.000 + nominal bebas.
- Batas nominal: minimal Rp 10.000, maksimal Rp 100.000.000 per transaksi (konstanta di `src/config/donation.ts`, catat bahwa batas bisa disesuaikan).
- Identitas: nama (wajib untuk guest, otomatis dari akun jika login), email atau nomor WhatsApp (minimal salah satu).
- "Donasi atas nama orang lain": toggle + isi nama.
- Pesan/doa (opsional, maks 300 karakter) + toggle anonim.
- Ringkasan: program, nominal, biaya (jika ada; MVP tanpa biaya tambahan), total.
- Metode pembayaran dipilih di jendela Midtrans Snap (bukan form sendiri).
- Program tidak aktif/selesai/kedaluwarsa → halaman informasi, form tidak tampil.
- Bottom nav disembunyikan (lihat phase-2/task-08).
- Validasi inline, loading state tombol, error state.

**Validasi** (`src/lib/validations/donation.ts`): nominal integer rupiah, nama 2–100 karakter, email valid, nomor telepon format Indonesia, pesan di-trim dan panjang dibatasi. Skema yang sama dipakai di server (task-02).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/app/(public)/donasi/[programId]/page.tsx`
- `src/components/donation/*`
- `src/lib/validations/donation.ts`
- `src/config/donation.ts`
- `tests/unit/donation-validation.test.ts`

## Acceptance Criteria
- [x] Form tampil dan tervalidasi di sisi client.
- [x] Nominal di bawah/atas batas ditolak.
- [x] Program tidak aktif tidak bisa diakses form-nya.
- [x] Skema validasi bersama siap dipakai server.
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
Migrasi SQL `prisma/migrations/20261212020000_phase3_donation/migration.sql` dibuat via `prisma migrate diff` dan divalidasi dengan `prisma validate` karena PostgreSQL lokal belum berjalan di lingkungan eksekusi. Tombol submit sudah langsung terhubung ke API donasi dan Midtrans Snap (task-02 s/d task-04).