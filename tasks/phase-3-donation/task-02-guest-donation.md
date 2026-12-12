# Task: Guest Donation

## Metadata
- Phase: 3
- Dependensi: phase-3/task-01
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Endpoint server untuk membuat donasi `PENDING` tanpa login, dengan validasi penuh di server.

## Ruang Lingkup
- Server action/route `POST /api/donations`.
- Pembuatan `orderId` unik.
- Rate limit.
- Penyimpanan doa sebagai `PENDING` moderasi.

## Di Luar Ruang Lingkup
- Pembuatan token Snap (task-04).
- Pengisian user login (task-03).

## Detail Spesifikasi
**Alur**
1. Validasi body dengan skema Zod dari task-01 (tolak field tak dikenal).
2. Ambil program dari DB: harus `ACTIVE`, belum lewat `endDate`.
3. Nominal ditentukan dari input tervalidasi; **jangan** menerima total, status, atau `paidAt` dari client.
4. Buat `orderId` unik: `DON-<yyyyMMdd>-<random 10 karakter base32/nanoid>`; cek tabrakan dengan unique constraint dan ulang jika gagal.
5. Simpan `Donation` status `PENDING` dalam transaksi DB; jika ada pesan, buat `DonationPrayer` status `PENDING` yang terhubung.
6. Kembalikan `{ orderId, donationId }`. Hindari mengembalikan data internal lain.

**Keamanan**
- Rate limit: maks 10 pembuatan donasi / 10 menit per IP.
- Sanitasi teks (trim, hapus karakter kontrol).
- Error ke client: pesan generik; detail ke log server.
- Cegah donasi ganda akibat klik berulang: terima `Idempotency-Key` dari client (UUID per sesi form); permintaan dengan key sama mengembalikan donasi yang sama.

## File yang Akan Dibuat/Diubah
- `src/app/api/donations/route.ts`
- `src/features/donations/services/create-donation.ts`
- `src/lib/utils/order-id.ts`
- `prisma/schema.prisma` (kolom `idempotencyKey` unik nullable) + migrasi
- `tests/unit/order-id.test.ts`, `tests/integration/create-donation.test.ts`

## Acceptance Criteria
- [ ] Guest bisa membuat donasi `PENDING` tanpa login.
- [ ] Nominal/status dari client yang tidak sah diabaikan atau ditolak.
- [ ] Program non-aktif ditolak.
- [ ] Idempotency key mencegah duplikat.
- [ ] Rate limit teruji.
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
Doa baru tampil publik setelah donasi `PAID` **dan** doa `APPROVED` oleh admin.