# Task: Timeline Alur Dana & Fitur Laporkan Program

## Metadata
- Phase: 11
- Dependensi: phase-2/task-03, phase-7/task-06
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Meningkatkan transparansi di halaman detail program dengan ringkasan visual alokasi dana (*Terkumpul → Dicairkan → Disalurkan → Sisa*) serta menyediakan mekanisme aduan komunitas (*"Laporkan Program"*) ke antrean moderasi admin.

## Ruang Lingkup
- Peningkatan komponen `DistributionReportList` / tab penyaluran pada `ProgramTabs` dengan rincian alokasi & pratinjau lampiran laporan.
- Model `ProgramReport` (aduan penyalahgunaan/ketidaksesuaian program).
- Tombol & bottom sheet *"Laporkan Program"* di `/program/[slug]`.
- Halaman antrean moderasi aduan di `/admin/aduan` (atau tab khusus di `/admin/program`).

## Di Luar Ruang Lingkup
- Penonaktifan program otomatis tanpa review admin.

## Detail Spesifikasi
**Timeline / Alokasi Dana Program**
- Pada tab penyaluran detail program, tampilkan breakdown numerik konsisten:
  - Dana terkumpul bersih (`PAID`)
  - Dana telah dicairkan ke penyelenggara (`Withdrawal.PAID`)
  - Dana tercatat telah disalurkan (`Distribution`)
  - Sisa dana tercatat di platform
- Lampiran bukti penyaluran (`attachmentUrls` pada `DistributionReport`) dapat diperbesar dengan modal/lightbox ramah sentuhan.

**Aduan Program (`ProgramReport`)**
- Model `ProgramReport`: `id`, `programId`, `reporterUserId?`, `reporterEmail?`, `reason` (enum: `SUSPECTED_FRAUD`, `INACCURATE_INFO`, `STALLED_DISTRIBUTION`, `ALREADY_ENDED`, `OTHER`), `details`, `status` (`OPEN`, `REVIEWED`, `DISMISSED`), `adminNote?`, `reviewedById?`, `reviewedAt?`, timestamps.
- Guest dan user login dapat mengirim aduan dengan rate limit per IP + validasi Zod.
- Admin dapat meninjau aduan, menandai ditindaklanjuti atau ditolak, dan jika relevan men-suspend program lewat action admin yang sudah ada (dengan `AuditLog`).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/validations/program-report.ts`
- `src/features/programs/services/program-abuse-report.ts`
- `src/components/program/distribution-report-list.tsx`
- `src/components/program/report-program-sheet.tsx`
- `src/app/(public)/program/[slug]/page.tsx`
- `src/app/admin/aduan/page.tsx`
- `src/config/admin-navigation.ts`
- `tests/integration/program-abuse-report.test.ts`

## Acceptance Criteria
- [x] Breakdown alokasi dana cocok dengan agregasi `PAID`, `Withdrawal`, dan `Distribution`.
- [x] Aduan program tervalidasi server-side, terkena rate limit, dan muncul di antrean admin.
- [x] Admin wajib terotorisasi (`Role.ADMIN`) saat memproses aduan.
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
Jaga agar tombol *"Laporkan Program"* tampil tidak mencolok di bagian bawah detail program sehingga tidak mengganggu CTA utama donasi.
