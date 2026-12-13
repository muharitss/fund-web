# Task: Seed Articles & Updates

## Metadata
- Phase: 9
- Dependensi: phase-9/task-02
- Estimasi: M
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Seed minimal 8 artikel (5 kategori) dan minimal 12 update program.

## Ruang Lingkup
- Kategori artikel, artikel dengan variasi status.
- Update program dengan foto dan tanggal realistis.

## Di Luar Ruang Lingkup
- Konten keagamaan yang memerlukan rujukan (hindari atau beri sumber).

## Detail Spesifikasi
- 5 kategori, misalnya: Edukasi Zakat, Kisah Inspiratif, Laporan Program, Info Lembaga, Panduan Aplikasi.
- Minimal 8 artikel: mayoritas `PUBLISHED`, 1–2 `DRAFT`, 1 terjadwal masa depan; 1 `isFeatured`; tanggal tersebar.
- Konten topik praktis (cara berdonasi, cara memakai kalkulator, pentingnya transparansi). **Jangan menulis dalil, hadis, fatwa, atau nilai nisab/tarif** kecuali dengan sumber yang diverifikasi; bila perlu, ganti dengan rujukan umum "konsultasikan dengan amil".
- HTML artikel sederhana dan lolos sanitasi; sertakan 1 artikel dengan tabel/gambar/heading untuk menguji tipografi.
- Minimal 12 `ProgramUpdate` pada program `ACTIVE/COMPLETED`, minimal 1 dengan foto, tanggal setelah `startDate` program dan sebelum sekarang.
- Gambar dari aset lokal; tanpa URL Cloudinary palsu.
- Penulis diisi nama fiktif demo atau "Tim Redaksi (Demo)".
- Idempotent berdasarkan slug.

## File yang Akan Dibuat/Diubah
- `prisma/seed/articles.ts`, `prisma/seed/program-updates.ts`
- `public/images/seed/articles/*`
- `tests/integration/seed-articles.test.ts` (draft/terjadwal tidak tampil publik)

## Acceptance Criteria
- [x] Minimal 8 artikel di 5 kategori dan 12 update.
- [x] Draft dan terjadwal tidak tampil publik.
- [x] Update hanya pada program publik dengan tanggal valid.
- [x] Tidak ada klaim keagamaan tanpa sumber.
- [x] Lint, typecheck, test lulus (eksekusi DB langsung menunggu PostgreSQL lokal).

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
Konten demo wajib diganti lembaga sebelum production.