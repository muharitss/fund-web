# Task: Profil

## Metadata
- Phase: 5
- Dependensi: phase-1/task-06, phase-5/task-01
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Halaman `/akun/profil` untuk mengubah data diri, avatar, dan password.

## Ruang Lingkup
- Ubah nama, telepon, alamat, bio.
- Unggah avatar (Cloudinary, dengan fallback jika belum dikonfigurasi).
- Ganti password.

## Di Luar Ruang Lingkup
- Ganti email dengan verifikasi (ditunda sampai layanan email tersedia).
- Hapus akun (perlu kebijakan retensi data finansial; di luar MVP).

## Detail Spesifikasi
- Wajib login; update hanya untuk `user.id` dari session.
- Field `role`, `email`, `isActive` tidak bisa diubah dari form ini; payload dengan field itu diabaikan.
- Validasi Zod: nama 2–100, telepon format Indonesia, bio maks 300.
- **Avatar**: unggah via server atau signed upload; validasi MIME (jpeg/png/webp), ukuran maks 2 MB; simpan URL + public ID; hapus avatar lama setelah yang baru sukses. Jika Cloudinary belum dikonfigurasi, sembunyikan tombol unggah dan tampilkan inisial nama (tanpa tombol palsu).
- **Ganti password**: wajib password lama, password baru min 8 (huruf + angka), hash ulang; rate limit; setelah ganti, session lain dibatalkan jika memungkinkan, catat di audit log (tanpa menyimpan password).
- Toast sukses/gagal, loading state tombol.

## File yang Akan Dibuat/Diubah
- `src/app/(user)/akun/profil/page.tsx`
- `src/features/users/services/{update-profile.ts,change-password.ts}`
- `src/lib/cloudinary/{client.ts,upload.ts}`
- `src/lib/validations/profile.ts`
- `tests/integration/update-profile.test.ts`, `tests/integration/change-password.test.ts`

## Acceptance Criteria
- [ ] User hanya bisa mengubah profilnya sendiri.
- [ ] Field terlarang (role, email) diabaikan.
- [ ] Upload avatar memvalidasi tipe dan ukuran.
- [ ] Ganti password butuh password lama yang benar.
- [ ] Tanpa Cloudinary, UI tidak menampilkan tombol unggah palsu.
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
Kredensial: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Modul upload dipakai ulang di phase-6.