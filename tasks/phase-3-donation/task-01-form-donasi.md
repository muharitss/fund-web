# Task: Form Donasi

## Metadata
- Phase: 3
- Dependensi: phase-2/task-03
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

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
- [ ] Form tampil dan tervalidasi di sisi client.
- [ ] Nominal di bawah/atas batas ditolak.
- [ ] Program tidak aktif tidak bisa diakses form-nya.
- [ ] Skema validasi bersama siap dipakai server.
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
Tombol submit sementara menampilkan pesan "Pembayaran belum aktif" sampai task-02 s/d 04 selesai; tombol tersebut jangan dibuat seolah berhasil.