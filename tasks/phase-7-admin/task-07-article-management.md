# Task: Article Management

## Metadata
- Phase: 7
- Dependensi: phase-7/task-01, phase-2/task-05
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Admin dapat membuat, mengedit, menjadwalkan, dan mengelola artikel serta kategorinya.

## Ruang Lingkup
- CRUD artikel di `/admin/artikel`.
- Pengelolaan kategori artikel.
- Editor rich text, unggah cover.
- Status `DRAFT/PUBLISHED`, jadwal terbit, artikel unggulan.

## Di Luar Ruang Lingkup
- Komentar, tag lanjutan (`ArticleTag` opsional, tunda jika tidak dibutuhkan).

## Detail Spesifikasi
- Field: judul (10–150), slug (otomatis, bisa diedit sebelum terbit, unik), excerpt (maks 200), isi (min 100 karakter), kategori, cover, penulis (`authorName`), `isFeatured`, `publishedAt`.
- Editor rich text: gunakan library yang sama dengan phase-6/task-02 untuk konsistensi; output disanitasi **saat simpan dan saat render**.
- Publikasi: `PUBLISHED` dengan `publishedAt` sekarang atau tanggal mendatang (terjadwal; publik hanya melihat jika `publishedAt <= sekarang`, sudah dijaga di phase-2/task-04).
- Hanya satu artikel unggulan aktif pada satu waktu (mengatur unggulan baru melepas yang lama dalam transaction), atau mengikuti aturan phase-2/task-04; konsisten satu pendekatan.
- Slug berubah setelah terbit: simpan perubahan, tetapi catat risiko tautan lama putus; jangan membuat redirect sendiri kecuali dikerjakan eksplisit.
- Hapus artikel: soft delete atau arsip (`isArchived`), bukan hard delete, agar tautan dan audit tetap terjaga.
- Kategori: tambah, ubah nama, urutkan; tidak bisa dihapus jika masih dipakai artikel.
- Unggah cover: JPEG/PNG/WebP maks 3 MB; jika Cloudinary belum dikonfigurasi, sediakan input URL gambar valid sebagai alternatif atau nonaktifkan dengan penjelasan (tanpa tombol palsu).
- Audit log pada publish, unpublish, dan hapus/arsip.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi (`isArchived`, bila belum ada)
- `src/app/admin/artikel/page.tsx`, `.../baru/page.tsx`, `.../[id]/edit/page.tsx`
- `src/features/articles/services/{create-article.ts,update-article.ts,publish-article.ts,archive-article.ts}`
- `src/lib/validations/article.ts`
- `tests/integration/admin-article.test.ts` (sanitasi, slug unik, jadwal, kategori terpakai)

## Acceptance Criteria
- [x] Admin bisa membuat, menerbitkan, menjadwalkan, dan mengarsipkan artikel.
- [x] Konten tersanitasi di simpan dan render.
- [x] Slug unik dijamin.
- [x] Kategori terpakai tidak bisa dihapus.
- [x] Non-admin ditolak.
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
Konten agama pada artikel harus bersumber; tambahkan field catatan sumber opsional agar editor terbiasa mencantumkan rujukan.