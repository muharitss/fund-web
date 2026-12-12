# Task: Kabar List

## Metadata
- Phase: 2
- Dependensi: phase-2/task-01
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Halaman `/kabar` berisi daftar artikel dengan pencarian, filter kategori, artikel unggulan, dan pagination.

## Ruang Lingkup
- Search, filter kategori, artikel unggulan, daftar, pagination.

## Di Luar Ruang Lingkup
- Detail artikel, manajemen artikel admin.

## Detail Spesifikasi
**Query params**: `q`, `kategori` (slug), `halaman`.
- Hanya artikel `PUBLISHED` dengan `publishedAt <= sekarang`.
- Artikel unggulan: 1 artikel `isFeatured` terbaru, tampil besar di atas (hanya di halaman 1 tanpa filter/pencarian).
- Daftar: 10 per halaman, urut `publishedAt desc`.
- Chip kategori dari tabel `ArticleCategory` (dinamis).
- Search minimal 2 karakter pada judul dan excerpt.
- Empty state dan skeleton.
- Validasi query dengan Zod.

## File yang Akan Dibuat/Diubah
- `src/app/(public)/kabar/page.tsx`
- `src/features/articles/services/list-articles.ts`
- `src/components/article/*`
- `tests/integration/list-articles.test.ts`

## Acceptance Criteria
- [x] Artikel draft atau terjadwal masa depan tidak tampil.
- [x] Filter, search, dan pagination bekerja.
- [x] Artikel unggulan hanya di halaman 1 tanpa filter.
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
Kategori artikel mengikuti seed (phase-9/task-05): minimal 5 kategori.