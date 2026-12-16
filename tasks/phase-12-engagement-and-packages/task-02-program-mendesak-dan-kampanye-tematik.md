# Task: Program Mendesak, Kampanye Tematik & Kurasi Hero

## Metadata
- Phase: 12
- Dependensi: phase-2/task-01, phase-2/task-02, phase-7/task-02
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Memberikan kemampuan kurasi editorial bagi admin untuk menandai program **Mendesak / Darurat**, mengelompokkan program dalam **Kampanye Tematik Musiman** (mis. Ramadan, Qurban, Jumat Berkah, Tanggap Bencana), serta mengatur urutan pin **Hero Carousel** dan banner pengumuman di beranda.

## Ruang Lingkup
- Kolom `isUrgent`, `heroOrder?`, dan relasi/tag `CampaignTag` di `Program`.
- Filter cepat berdasarkan tag tematik & status mendesak di `/program`.
- Panel kurasi hero & tag tematik di `/admin/program` dan `/admin/pengaturan`.
- Badge "Mendesak" pada `ProgramCard` & `HeroCarousel`.

## Di Luar Ruang Lingkup
- Penambahan menu kelima pada bottom navigation.

## Detail Spesifikasi
**Skema Data**
- Pada `Program`: `isUrgent Boolean @default(false)`, `heroOrder Int?` (bila di-set, diprioritaskan di `getHeroPrograms` sebelum fallback ke program aktif terbaru).
- Model `CampaignTag` + pivot `ProgramCampaignTag`: `id`, `slug`, `name`, `isActive`, `sortOrder`.
- Pengaturan opsional banner info tipis di `SiteSetting` (teks singkat + tautan opsional + toggle aktif).

**UI Mobile-Only**
- Di `/program`, tambahkan horizontal scrollable filter chips untuk tag tematik aktif tanpa overflow horizontal container utama.
- Di `ProgramCard`, badge *"Mendesak"* menggunakan warna warning/danger sesuai design system (tidak semua hijau).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/programs/services/get-home-programs.ts`
- `src/features/programs/services/list-programs.ts`
- `src/components/program/program-card.tsx`
- `src/components/program/program-filters.tsx`
- `src/components/public/hero-carousel.tsx`
- `src/app/admin/program/page.tsx`
- `tests/integration/program-curation.test.ts`

## Acceptance Criteria
- [ ] Admin dapat mengatur pin urutan hero carousel dan menandai program mendesak.
- [ ] Filter tag tematik dan mendesak di `/program` berjalan bersama pencarian & pagination.
- [ ] Tidak terjadi horizontal overflow pada viewport 375px dan 430px.
- [ ] Lint, typecheck, test terkait lulus.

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
Semua perubahan flag kurasi oleh admin wajib tercatat di `AuditLog`.
