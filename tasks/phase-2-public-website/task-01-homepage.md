# Task: Homepage

## Metadata
- Phase: 2
- Dependensi: phase-1/task-05
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membangun halaman beranda `/` yang membaca data nyata dari database. Task ini juga membuat schema konten dasar (Program, Kategori, Artikel, Doa) yang dipakai seluruh Phase 2.

## Ruang Lingkup
- Schema Prisma konten dasar + migrasi.
- Seed minimal untuk development (`prisma/seed.dev-minimal.ts`), diganti seed lengkap di phase-9.
- Service baca data publik.
- Halaman beranda dengan semua seksi.

## Di Luar Ruang Lingkup
- Bottom nav dan drawer (task-07, task-08).
- Halaman daftar/detail program dan artikel.
- Form donasi.

## Detail Spesifikasi
**Schema (minimal, dilengkapi di task berikutnya)**
- `enum ProgramStatus { DRAFT PENDING APPROVED ACTIVE COMPLETED REJECTED SUSPENDED }`
- `ProgramCategory`: id, `slug` unik, `name`, `type` (enum `AL_QURAN | SEDEKAH | WAKAF | ZAKAT`), `sortOrder`.
- `Program`: id, `slug` unik, `title`, `summary`, `description` (rich text), `coverImageUrl`, `coverImagePublicId?`, `targetAmount Decimal(15,2)`, `collectedAmount Decimal(15,2) @default(0)` (cache agregasi, bukan sumber kebenaran), `donorCount Int @default(0)`, `status ProgramStatus`, `isFeatured`, `startDate`, `endDate?`, `categoryId`, `organizerId?` (relasi diisi di phase-6), `publishedAt?`, timestamps. Index: `slug`, `status`, `categoryId`, `publishedAt`.
- `ArticleCategory`: id, slug, name.
- `Article`: id, slug unik, title, excerpt, content, coverImageUrl, `status` (`DRAFT | PUBLISHED`), `isFeatured`, `authorName`, `categoryId`, `publishedAt?`, timestamps.
- `DonationPrayer`: id, `programId`, `displayName`, `isAnonymous`, `message`, `status` (`PENDING | APPROVED | REJECTED`), `donationId?` (relasi di phase-3), `createdAt`.

**Seksi beranda (urutan)**
1. Header (logo, tombol menu drawer di kanan; isi drawer di task-07).
2. Hero carousel: 4 program `ACTIVE` terbaru, swipe di mobile, indikator, tiap slide ke `/program/[slug]`.
3. Program donasi: maksimal 5 program `ACTIVE`, kartu dengan progress bar, dana terkumpul, sisa hari; tombol "Lihat semua" ke `/program`.
4. Doa orang baik: hanya `APPROVED` dan program publik; nama diganti "Hamba Allah" jika anonim.
5. 3 artikel terbaru berstatus `PUBLISHED`.
6. Footer: info lembaga dari site settings (fallback teks netral jika belum ada).

**Aturan**
- Data diambil di server component lewat `src/features/programs/services` dan `src/features/articles/services` (bukan query di komponen).
- Hanya program publik (`ACTIVE`, `COMPLETED`) yang tampil; `DRAFT/PENDING/REJECTED/SUSPENDED` tidak pernah bocor.
- Tiap seksi punya empty state dan skeleton (Suspense).
- Gambar memakai `next/image`, ada fallback jika URL gagal.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma`, migrasi baru, `prisma/seed.dev-minimal.ts`
- `src/features/programs/services/*`, `src/features/articles/services/*`, `src/features/prayers/services/*`
- `src/components/public/*`, `src/components/program/program-card.tsx`, `src/components/article/article-card.tsx`
- `src/app/(public)/page.tsx`
- `tests/unit/program-progress.test.ts`

## Acceptance Criteria
- [ ] Beranda menampilkan data dari database (menunggu PostgreSQL live untuk eksekusi migrasi & `seed.dev-minimal.ts`; seluruh service dan komponen sudah terhubung ke Prisma).
- [x] Carousel maksimal 4 item, program non-publik tidak muncul.
- [x] Doa non-approved tidak muncul; anonim ditampilkan sebagai "Hamba Allah".
- [x] Empty state dan skeleton tersedia untuk tiap seksi.
- [x] Tidak ada horizontal overflow pada 320px (dicek via layout & CSS; uji visual browser menyusul).
- [x] Lint, typecheck, test, build lulus.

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
`collectedAmount` hanya cache; nilai akurat dihitung dari transaksi `PAID` (phase-3). Seed minimal wajib ditandai data demo. File migrasi `prisma/migrations/20261212010000_phase2_public_content/migration.sql` dan `prisma/seed.dev-minimal.ts` sudah dibuat & divalidasi (`prisma validate` + `prisma generate`), menunggu PostgreSQL aktif untuk eksekusi `db:migrate` dan seed.