# Task: Riwayat Transaksi

## Metadata
- Phase: 3
- Dependensi: phase-3/task-06, phase-1/task-06
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Riwayat donasi milik user login di `/akun/riwayat` dan detail di `/akun/riwayat/[id]`.

## Ruang Lingkup
- Daftar riwayat dengan filter status dan pagination.
- Detail donasi.

## Di Luar Ruang Lingkup
- Riwayat zakat (phase-4/task-05; nantinya digabung dalam tab riwayat).
- Ringkasan dashboard (phase-5).

## Detail Spesifikasi
- Wajib login (`requireUser()`); query selalu dibatasi `where: { userId: user.id }`.
- Detail: akses ke donasi milik user lain → 404 (bukan 403, agar keberadaan tidak bocor).
- Daftar: urut terbaru, 10 per halaman, filter status (Semua, Berhasil, Menunggu, Gagal/Kedaluwarsa).
- Kartu: program, nominal, status (badge), tanggal (Asia/Jakarta).
- Detail: order ID, metode, waktu bayar, nama atas nama (jika ada), pesan, status doa (menunggu/disetujui/ditolak) dalam bahasa netral.
- Donasi `PENDING` menyediakan tombol "Lanjutkan pembayaran".
- Empty state dengan ajakan melihat program.
- Hanya donasi `PAID` dihitung di ringkasan; di sini semua status tampil.

## File yang Akan Dibuat/Diubah
- `src/app/(user)/akun/riwayat/page.tsx`, `src/app/(user)/akun/riwayat/[id]/page.tsx`
- `src/features/donations/services/list-user-donations.ts`, `get-user-donation.ts`
- `src/components/account/donation-history-item.tsx`
- `tests/integration/user-donation-history.test.ts` (termasuk akses lintas user)

## Acceptance Criteria
- [x] User hanya melihat donasinya sendiri.
- [x] Akses ID milik user lain menghasilkan 404.
- [x] Filter dan pagination bekerja.
- [x] Belum login diarahkan ke `/masuk` dengan `callbackUrl`.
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
Uji IDOR (akses data user lain) adalah bagian wajib dari test integrasi.