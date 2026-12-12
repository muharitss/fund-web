# Task: User Donation

## Metadata
- Phase: 3
- Dependensi: phase-3/task-02, phase-1/task-06
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Mengaitkan donasi dengan akun jika user sedang login, tanpa mengubah kemudahan guest donation.

## Ruang Lingkup
- Isi otomatis form dari profil.
- Pengaitan `userId` di server.
- Opsi "klaim donasi guest" berdasarkan email terverifikasi (opsional, catat jika ditunda).

## Di Luar Ruang Lingkup
- Riwayat (task-07).

## Detail Spesifikasi
- `userId` **hanya** diambil dari session server, tidak dari body request.
- Isi otomatis: nama dan email dari akun (masih bisa diubah, kecuali `userId`).
- Pengguna login tetap bisa memilih anonim: nama tidak ditampilkan publik, tetapi `userId` tetap tersimpan untuk riwayat pribadi.
- Guest yang kemudian mendaftar dengan email sama tidak otomatis mengklaim donasi lama (cegah pengambilalihan data); klaim hanya jika email sudah terverifikasi — jika verifikasi email belum ada, tunda fitur ini dan catat.

## File yang Akan Dibuat/Diubah
- `src/features/donations/services/create-donation.ts`
- `src/components/donation/donation-form.tsx`
- `tests/integration/create-donation-user.test.ts`

## Acceptance Criteria
- [ ] Donasi user login memiliki `userId` dari session.
- [ ] `userId` di body request diabaikan.
- [ ] Guest tetap bisa donasi.
- [ ] Anonim tidak membocorkan nama di tampilan publik.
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
Keputusan klaim donasi guest dicatat di laporan.