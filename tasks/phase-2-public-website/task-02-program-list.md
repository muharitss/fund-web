# Task: Program List

## Metadata
- Phase: 2
- Dependensi: phase-2/task-01
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Halaman `/program` dengan pencarian, filter, sorting, dan pagination.

## Ruang Lingkup
- Search, filter kategori, filter status, sorting, pagination.
- State filter tersimpan di URL query.

## Di Luar Ruang Lingkup
- Detail program.

## Detail Spesifikasi
**Query params**: `q`, `kategori` (`AL_QURAN|SEDEKAH|WAKAF|ZAKAT`), `status` (`aktif|selesai`), `urut` (`terbaru|mendesak|terbanyak`), `halaman`.
- Search: judul dan ringkasan, case-insensitive, minimal 2 karakter, debounce 400 ms.
- Kategori: chip horizontal scroll (Semua + 4 kategori).
- Status: default `aktif`.
- Sorting: `terbaru` = `publishedAt desc`; `mendesak` = `endDate asc` (hanya yang punya endDate); `terbanyak` = `collectedAmount desc`.
- Pagination: 10 item/halaman, validasi param (halaman minimal 1, nilai tidak valid → default).
- Validasi query dengan Zod di server; jangan percaya param mentah.
- Hanya program publik.
- Empty state ("Program tidak ditemukan") dengan tombol reset filter.
- Skeleton saat loading.

## File yang Akan Dibuat/Diubah
- `src/app/(public)/program/page.tsx`
- `src/features/programs/services/list-programs.ts`
- `src/lib/validations/program-query.ts`
- `src/components/program/program-filters.tsx`
- `tests/unit/program-query.test.ts`, `tests/integration/list-programs.test.ts`

## Acceptance Criteria
- [ ] Semua filter dan sorting bekerja dan tercermin di URL.
- [ ] Param tidak valid tidak menyebabkan error 500.
- [ ] Program non-publik tidak pernah tampil.
- [ ] Pagination benar di halaman pertama, tengah, dan terakhir.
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
Pencarian cukup `contains` + `mode: insensitive`; full-text search di luar MVP.