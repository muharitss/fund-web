# Task: Program Update

## Metadata
- Phase: 6
- Dependensi: phase-6/task-04, phase-2/task-03
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Organizer dapat memposting kabar terbaru pada program aktif, yang tampil di tab "Kabar Terbaru" halaman detail program.

## Ruang Lingkup
- Form buat, ubah, dan hapus update di `/organizer/program/[id]/kabar`.
- Unggah foto update.
- Tampilan di detail program (memakai model `ProgramUpdate` dari phase-2/task-03).

## Di Luar Ruang Lingkup
- Laporan penyaluran (phase-7/task-06).

## Detail Spesifikasi
- Hanya organizer pemilik program dengan status `ACTIVE` atau `COMPLETED`.
- Field: judul (5–120), isi (min 20, disanitasi), foto opsional (jpeg/png/webp, maks 3 MB, maks 4 foto), `publishedAt` default sekarang.
- Foto disimpan via Cloudinary (publik, karena konten publik). Jika Cloudinary belum dikonfigurasi, sembunyikan unggah foto (tanpa tombol palsu).
- Hapus update: soft delete atau hard delete? **Keputusan**: update bersifat konten, boleh dihapus pemiliknya, tetapi penghapusan tercatat di audit log.
- Admin dapat menyembunyikan update yang melanggar (di phase-7/task-02).
- Rate limit: maks 10 update per program per hari.

## File yang Akan Dibuat/Diubah
- `src/app/(organizer)/organizer/program/[id]/kabar/page.tsx`
- `src/features/programs/services/{create-update.ts,update-update.ts,delete-update.ts}`
- `src/lib/validations/program-update.ts`
- `tests/integration/program-update.test.ts` (kepemilikan, status program, sanitasi)

## Acceptance Criteria
- [ ] Update muncul di detail program publik.
- [ ] Organizer lain tidak bisa mengubah update ini.
- [ ] Konten berbahaya disanitasi.
- [ ] Program non-aktif/draft tidak bisa menerima update.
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
Gunakan modul upload Cloudinary dari phase-5/task-05.