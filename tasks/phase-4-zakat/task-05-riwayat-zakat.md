# Task: Riwayat Zakat

## Metadata
- Phase: 4
- Dependensi: phase-4/task-04, phase-3/task-07
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menampilkan riwayat zakat milik user login, terpisah dari donasi namun mudah ditemukan.

## Ruang Lingkup
- Tab "Donasi" dan "Zakat" di `/akun/riwayat`.
- Detail zakat `/akun/riwayat/zakat/[id]`.

## Di Luar Ruang Lingkup
- Bukti/sertifikat zakat (di luar MVP).

## Detail Spesifikasi
- Query dibatasi `userId` session; akses data user lain → 404.
- Daftar: jenis zakat, nominal, status, tanggal; filter status; pagination 10 per halaman.
- Detail: order ID, jenis, ringkasan perhitungan dari `calculationSnapshot` (tanpa membocorkan data lain), status, waktu bayar.
- Transaksi `PENDING` bisa dilanjutkan pembayarannya.
- Empty state mengarah ke `/zakat`.
- Total zakat tidak digabung dengan total donasi.

## File yang Akan Dibuat/Diubah
- `src/app/(user)/akun/riwayat/page.tsx` (tab)
- `src/app/(user)/akun/riwayat/zakat/[id]/page.tsx`
- `src/features/zakat/services/list-user-zakat.ts`, `get-user-zakat.ts`
- `tests/integration/user-zakat-history.test.ts` (termasuk uji IDOR)

## Acceptance Criteria
- [ ] User hanya melihat zakatnya sendiri.
- [ ] ID user lain menghasilkan 404.
- [ ] Zakat dan donasi tidak tercampur di total.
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
Guest tidak punya riwayat; halaman status pembayaran tetap bisa diakses via orderId.