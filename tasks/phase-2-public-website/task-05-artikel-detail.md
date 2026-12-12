# Task: Artikel Detail

## Metadata
- Phase: 2
- Dependensi: phase-2/task-04
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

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
- [ ] Artikel draft menghasilkan 404.
- [ ] Konten berbahaya tidak dirender.
- [ ] Artikel terkait benar dan tidak duplikat.
- [ ] Tidak ada overflow horizontal untuk gambar/tabel panjang.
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
Editor rich text untuk admin dibahas di phase-7/task-07.