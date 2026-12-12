# Task: Tentang Kami

## Metadata
- Phase: 2
- Dependensi: phase-1/task-05
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Halaman `/tentang` berisi informasi lembaga yang diambil dari pengaturan situs, serta model `SiteSetting` yang dipakai juga oleh footer dan drawer.

## Ruang Lingkup
- Model `SiteSetting` dan service baca.
- Halaman tentang: profil lembaga, legalitas, kontak, media sosial.
- Footer dan drawer memakai data yang sama.

## Di Luar Ruang Lingkup
- UI admin untuk mengubah pengaturan (phase-7/task-10).

## Detail Spesifikasi
- `SiteSetting`: `key` unik, `value Json`, `updatedAt`, `updatedById?`.
- Kunci: `org.name`, `org.description`, `org.logoUrl`, `org.address`, `contact.whatsapp`, `contact.email`, `contact.website`, `social.instagram|facebook|youtube|tiktok`, `legal.items` (array `{label, number, isPlaceholder}`).
- Service `getSiteSettings()` dengan cache ringan (`unstable_cache`/revalidate tag `site-settings`).
- **Jangan mengarang legalitas.** Jika `legal.items` kosong atau `isPlaceholder=true`, tampilkan pesan "Informasi legalitas belum dilengkapi" atau label "Contoh/Demo" yang jelas.
- Tautan kontak: `https://wa.me/<nomor>` (sanitasi nomor), `mailto:`; tombol hanya muncul jika datanya ada (tidak ada tombol palsu).
- Fallback jika setting belum ada: nama "Fund & Zakat" dan teks netral tanpa klaim.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/settings/services/get-site-settings.ts`
- `src/app/(public)/tentang/page.tsx`
- `src/components/public/site-footer.tsx`
- `tests/unit/site-settings.test.ts`

## Acceptance Criteria
- [x] Halaman menampilkan data dari DB dan aman jika data kosong.
- [x] Legalitas placeholder terlihat jelas sebagai demo.
- [x] Tidak ada tautan/tombol dengan data kosong.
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
Data awal diisi di phase-9/task-08.