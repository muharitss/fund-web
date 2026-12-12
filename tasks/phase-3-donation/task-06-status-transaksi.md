# Task: Status Transaksi

## Metadata
- Phase: 3
- Dependensi: phase-3/task-05
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Halaman status pembayaran `/donasi/status/[orderId]` yang membaca status dari database dan aman untuk guest.

## Ruang Lingkup
- Halaman status dengan polling ringan.
- Tombol "Cek status" yang memicu rekonsiliasi server.
- Akses aman untuk guest.

## Di Luar Ruang Lingkup
- Riwayat lengkap (task-07).

## Detail Spesifikasi
- `orderId` acak panjang sudah sulit ditebak, tetapi halaman **hanya** menampilkan data minimal: nama program, nominal, status, waktu, metode. Tidak menampilkan email/telepon donor.
- Status ditampilkan dengan visual jelas: Menunggu pembayaran, Berhasil, Gagal, Kedaluwarsa, Dibatalkan.
- Polling tiap 5 detik maksimal 2 menit selama `PENDING`, lalu berhenti dan tampilkan tombol "Cek status".
- Tombol cek status memanggil `POST /api/payments/reconcile` (rate limit; hanya memakai Midtrans Status API lewat `reconcileTransaction`). Status **tidak** ditentukan oleh query string redirect Midtrans.
- `PENDING`: tampilkan tombol "Lanjutkan pembayaran" (membuka Snap dengan token yang masih valid) dan batas waktu.
- `PAID`: ucapan terima kasih, tombol kembali ke program, tombol bagikan program.
- `FAILED/EXPIRED/CANCELLED`: tombol "Donasi lagi" ke form program.
- `orderId` tidak ada → 404.

## File yang Akan Dibuat/Diubah
- `src/app/(public)/donasi/status/[orderId]/page.tsx`
- `src/app/api/payments/reconcile/route.ts`
- `src/components/donation/status-card.tsx`, `use-payment-polling.ts`
- `tests/integration/reconcile-endpoint.test.ts`

## Acceptance Criteria
- [ ] Status berasal dari DB, bukan parameter URL.
- [ ] Data pribadi donor tidak tampil.
- [ ] Polling berhenti sesuai batas.
- [ ] Rekonsiliasi dibatasi rate limit.
- [ ] Semua status memiliki tampilan sendiri.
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
Mode mock: sediakan tombol simulasi hanya di development (dilindungi `NODE_ENV !== "production"`) agar alur bisa diuji tanpa Midtrans.