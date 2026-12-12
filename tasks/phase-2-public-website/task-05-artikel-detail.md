# Task: Artikel Detail

## Metadata
- Phase: 2
- Dependensi: phase-2/task-04
- Estimasi: S
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Halaman `/kabar/[slug]` dengan konten artikel yang aman dan nyaman dibaca.

## Ruang Lingkup
- Judul, cover, kategori, penulis, tanggal, isi, artikel terkait, tombol share.

## Di Luar Ruang Lingkup
- Komentar, like.

## Detail Spesifikasi
- Slug tidak ada atau artikel belum `PUBLISHED` → 404.
- Isi artikel disanitasi dengan helper `src/lib/utils/sanitize.ts`; tipografi artikel (heading, list, blockquote, gambar responsif, tabel scroll horizontal di dalam container sendiri).
- Artikel terkait: maksimal 3, kategori sama, tidak termasuk artikel ini; jika kurang, isi dengan artikel terbaru.
- Share seperti di detail program (Web Share + salin tautan).
- Tanggal ditampilkan zona Asia/Jakarta.
- Metadata SEO + Open Graph.
- Tombol kembali ke `/kabar`.

## File yang Akan Dibuat/Diubah
- `src/app/(public)/kabar/[slug]/page.tsx`
- `src/features/articles/services/get-article.ts`
- `src/components/article/article-content.tsx`
- `tests/unit/sanitize.test.ts` (tambah kasus artikel)

## Acceptance Criteria
- [x] Artikel draft menghasilkan 404.
- [x] Konten berbahaya tidak dirender.
- [x] Artikel terkait benar dan tidak duplikat.
- [x] Tidak ada overflow horizontal untuk gambar/tabel panjang.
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
Editor rich text untuk admin dibahas di phase-7/task-07.