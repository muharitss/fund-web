# Task: Share Kit & Generator Poster/OG Card Dinamis

## Metadata
- Phase: 14
- Dependensi: phase-14/task-04
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membantu fundraiser dan donatur menyebarkan program lebih efektif melalui **Share Kit** berisi template caption siap salin (WhatsApp/Instagram) serta **gambar poster / OpenGraph card dinamis** yang memuat judul program, progres terkini, dan ajakan berdonasi.

## Ruang Lingkup
- Route handler generator gambar dinamis (`next/og` `ImageResponse`) di `/api/og/program/[slug]` (mendukung query `?ref=...` opsional).
- Komponen *Share Kit* di `/akun/fundraiser` (pilihan template caption + tombol salin & unduh poster untuk status WhatsApp/IG Story).
- Pembaruan `generateMetadata` OpenGraph image pada `/program/[slug]` dan `/program/[slug]/f/[code]`.

## Di Luar Ruang Lingkup
- Editor desain grafis bebas di browser.

## Detail Spesifikasi
**Keamanan & Performa**
- Endpoint `/api/og/program/[slug]` hanya merender program berstatus `ACTIVE` atau `COMPLETED` (lainnya → 404).
- Validasi panjang teks dan sanitasi nama fundraiser sebelum dirender ke SVG/OG image.
- Pasang header cache HTTP yang wajar (`Cache-Control: public, max-age=300, s-maxage=300`) agar tidak membebani server saat tautan ramai dibagikan di WhatsApp.
- Caption template menyediakan 3 varian singkat dalam Bahasa Indonesia (*Ajakan Umum*, *Jumat Berkah*, *Cerita Dampak*).

## File yang Akan Dibuat/Diubah
- `src/app/api/og/program/[slug]/route.tsx`
- `src/components/fundraiser/share-kit-sheet.tsx`
- `src/components/fundraiser/fundraiser-dashboard.tsx`
- `src/app/(public)/program/[slug]/page.tsx`
- `src/app/(public)/program/[slug]/f/[code]/page.tsx`
- `tests/integration/og-program-card.test.ts`

## Acceptance Criteria
- [x] Endpoint `/api/og/program/[slug]` menghasilkan PNG valid untuk program aktif dan 404 untuk program draft/rejected.
- [x] Fundraiser dapat menyalin caption dan mengunduh/membagikan poster langsung dari ponsel.
- [x] Lint, typecheck, test terkait lulus.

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
Uji tampilan OG image pada rasio 1200x630 (OpenGraph) dan opsi rasio vertikal/square untuk status WhatsApp jika disediakan.
