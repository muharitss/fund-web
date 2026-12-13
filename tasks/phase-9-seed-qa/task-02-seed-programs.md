# Task: Seed Programs

## Metadata
- Phase: 9
- Dependensi: phase-9/task-01
- Estimasi: M
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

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
- [x] Minimal 16 program, 4 per kategori, semua status variasi terwakili.
- [x] Seed idempotent.
- [x] Program non-publik tidak tampil di halaman publik.
- [x] Tidak ada URL gambar palsu dan seed tidak bergantung pada Cloudinary.
- [x] Data ditandai demo.
- [x] Lint, typecheck, test lulus (eksekusi `db:seed` langsung menunggu PostgreSQL lokal).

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
Program kategori `ZAKAT` mengikuti keputusan pemisahan dana zakat yang diangkat di phase-6/task-02; jika belum diputuskan, tandai di laporan.