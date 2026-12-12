# Task: Seed Programs

## Metadata
- Phase: 9
- Dependensi: phase-9/task-01
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Seed kategori dan minimal 16 program demo yang bervariasi dan konsisten dengan aturan visibilitas publik.

## Ruang Lingkup
- 4 kategori: `AL_QURAN`, `SEDEKAH`, `WAKAF`, `ZAKAT`.
- Program demo.

## Di Luar Ruang Lingkup
- Donasi, update, laporan (task berikutnya).

## Detail Spesifikasi
- Minimal 16 program, 4 per kategori.
- Variasi status: mayoritas `ACTIVE`, beberapa `PENDING`, `COMPLETED`, `REJECTED` (dengan `rejectionReason`), dan 1 `DRAFT`/`SUSPENDED` bila memungkinkan.
- Variasi target (mis. Rp 10 juta sampai Rp 500 juta), periode (ada yang tanpa `endDate`, ada yang mendesak), organizer (tersebar di 3 organizer), `isFeatured`, panjang deskripsi.
- `collectedAmount` dan `donorCount` **tidak diisi manual**; dihitung dari donasi seed di task-09. Awalnya 0.
- Judul dan deskripsi bersifat contoh yang jelas fiktif; **tidak memakai nama lembaga, tokoh, atau lokasi nyata sebagai klaim**, dan tidak menyertakan klaim dalil tanpa sumber. Tambahkan penanda "[DEMO]" di awal judul atau badge demo di UI.
- Gambar: aset lokal di `public/images/seed/` (buat placeholder sederhana, mis. gradient/ilustrasi SVG atau gambar berlisensi bebas yang tercatat) atau URL resmi yang valid. Jangan URL Cloudinary palsu. Seed tidak boleh gagal karena Cloudinary.
- Slug deterministik agar `upsert` idempotent.
- Hanya program publik (`ACTIVE/COMPLETED`) yang tampil di situs; uji.

## File yang Akan Dibuat/Diubah
- `prisma/seed/categories.ts`, `prisma/seed/programs.ts`
- `public/images/seed/*`
- `tests/integration/seed-programs.test.ts`

## Acceptance Criteria
- [ ] Minimal 16 program, 4 per kategori, semua status variasi terwakili.
- [ ] Seed idempotent.
- [ ] Program non-publik tidak tampil di halaman publik.
- [ ] Tidak ada URL gambar palsu dan seed tidak bergantung pada Cloudinary.
- [ ] Data ditandai demo.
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
Program kategori `ZAKAT` mengikuti keputusan pemisahan dana zakat yang diangkat di phase-6/task-02; jika belum diputuskan, tandai di laporan.