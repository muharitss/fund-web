# Task: Program Management (Organizer)

## Metadata
- Phase: 6
- Dependensi: phase-6/task-02, phase-3/task-05
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Dashboard organizer untuk memantau program, statusnya, dan statistik donasi.

## Ruang Lingkup
- Halaman `/organizer` (ringkasan) dan `/organizer/program` (daftar).
- Detail program `/organizer/program/[id]` dengan status dan statistik.
- Layout organizer: tetap mobile shell, navigasi sederhana.

## Di Luar Ruang Lingkup
- Pengajuan pencairan (UI di phase-7/task-05 bersama model `Withdrawal`).
- Update program (task-07).

## Detail Spesifikasi
- Seluruh query dibatasi `organizerId` milik user; program organizer lain → 404.
- Ringkasan: jumlah program per status, total dana terkumpul (dari donasi `PAID`), jumlah donatur.
- Daftar: filter status, urut terbaru, pagination.
- Detail: badge status (Draft, Menunggu review, Aktif, Selesai, Ditolak, Ditangguhkan), alasan penolakan atau penangguhan jika ada, tombol sesuai status (Edit, Ajukan, Lihat publik).
- Statistik: dana terkumpul vs target, donatur, donasi harian 30 hari terakhir (tabel atau grafik sederhana), donasi teratribusi fundraiser.
- Donatur anonim tetap anonim; organizer tidak melihat email/telepon donatur.
- Angka dihitung dari transaksi `PAID` (bukan hanya cache `collectedAmount`).
- Hanya `ORGANIZER` (guard server-side); admin boleh melihat lewat area admin, bukan lewat area ini.

## File yang Akan Dibuat/Diubah
- `src/app/(organizer)/organizer/page.tsx`, `.../program/page.tsx`, `.../program/[id]/page.tsx`
- `src/features/programs/services/{list-organizer-programs.ts,get-program-stats.ts}`
- `src/components/program/organizer-*.tsx`
- `tests/integration/organizer-programs.test.ts` (termasuk IDOR)

## Acceptance Criteria
- [ ] Organizer hanya melihat programnya sendiri.
- [ ] Statistik dihitung dari transaksi `PAID`.
- [ ] Data pribadi donatur tidak terlihat.
- [ ] Tombol aksi sesuai status.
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
Grafik boleh berupa komponen SVG sederhana; hindari library chart berat kecuali dibutuhkan dan dicatat.