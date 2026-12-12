# Task: User Management (Admin)

## Metadata
- Phase: 7
- Dependensi: phase-7/task-01, phase-1/task-06
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Admin dapat melihat, mencari, mengubah role, dan menonaktifkan pengguna dengan pengamanan terhadap eskalasi hak akses.

## Ruang Lingkup
- Halaman `/admin/pengguna` (daftar dan detail).
- Ubah role, aktif/nonaktif.
- Ringkasan aktivitas pengguna.

## Di Luar Ruang Lingkup
- Hapus akun permanen (donasi dan zakat harus tetap tercatat).
- Impersonasi pengguna.

## Detail Spesifikasi
- Daftar: pencarian nama/email, filter role dan status aktif, pagination server-side.
- Detail: profil, role, tanggal daftar, jumlah donasi dan zakat `PAID` (agregat), status organizer/fundraiser. Tidak menampilkan hash password.
- **Ubah role**: hanya `ADMIN`; role baru divalidasi enum; alasan wajib; audit log (before/after).
- **Pengamanan**:
  - Admin tidak bisa menurunkan atau menonaktifkan dirinya sendiri.
  - Tidak boleh menurunkan admin terakhir (minimal satu admin aktif).
  - Memberikan role `ADMIN` memerlukan konfirmasi ulang password admin yang bertindak.
  - Mengubah role `ORGANIZER`/`FUNDRAISER` secara manual dicatat; peringatkan jika profil verifikasinya tidak ada.
- **Nonaktifkan** (`isActive=false`): user tidak bisa login dan sesi aktif dibatalkan/diabaikan oleh guard; data transaksi tidak dihapus.
- Aksi pada user lain selalu dicek server-side; request dari non-admin ditolak.

## File yang Akan Dibuat/Diubah
- `src/app/admin/pengguna/page.tsx`, `src/app/admin/pengguna/[id]/page.tsx`
- `src/features/users/services/{list-users.ts,change-role.ts,set-active.ts}`
- `tests/integration/admin-user-management.test.ts` (admin terakhir, self-demote, non-admin, sesi user nonaktif)

## Acceptance Criteria
- [x] Role dan status aktif dapat diubah oleh admin dengan alasan tercatat.
- [x] Admin terakhir tidak bisa diturunkan atau dinonaktifkan.
- [x] User nonaktif tidak bisa login maupun memakai sesi lama.
- [x] Hash password tidak pernah dikirim ke client.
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
Guard `getCurrentUser()` harus mengecek `isActive` dari DB (atau token yang dibatalkan), bukan hanya dari JWT.