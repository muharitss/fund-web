# Task: Pengajuan Laporan Pertanggungjawaban (LPJ) Organizer

## Metadata
- Phase: 14
- Dependensi: phase-6/task-07, phase-7/task-05, phase-7/task-06
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Memberikan alur kerja bagi **Organizer** untuk menyusun dan mengirimkan **Laporan Pertanggungjawaban (LPJ)** realisasi atas dana pencairan (`Withdrawal`) yang sudah berstatus `PAID`, agar admin cukup mereview dan menerbitkannya menjadi `DistributionReport` publik.

## Ruang Lingkup
- Model `OrganizerLPJSubmission` (`DRAFT`, `SUBMITTED`, `APPROVED`, `REVISION_REQUIRED`).
- Halaman/form LPJ di portal organizer (`/organizer/pencairan` atau `/organizer/lpj`).
- Antrean review LPJ di admin (`/admin/penyaluran`) yang mengonversi LPJ disetujui menjadi entri `Distribution` + `DistributionReport` `PUBLISHED` secara atomik.

## Di Luar Ruang Lingkup
- Pencairan dana otomatis tanpa approval admin.

## Detail Spesifikasi
**Alur Bisnis**
- Organizer hanya bisa mengajukan LPJ untuk `Withdrawal` milik programnya sendiri yang berstatus `PAID`.
- Isi LPJ: nominal terealisasi (`Decimal(15,2)`, tidak melebihi nominal pencairan terkait + pencairan lain yang belum ber-LPJ), tanggal penyaluran, deskripsi penerima manfaat, uraian kegiatan (disanitasi), serta minimal 1 foto/dokumen bukti (Cloudinary).
- Saat admin menyetujui LPJ di dalam `prisma.$transaction`:
  - Buat record `Distribution` + `DistributionReport` (status `PUBLISHED`).
  - Catat `AuditLog` (`action: "LPJ_APPROVED_AND_PUBLISHED"`).
  - Kirim notifikasi ke organizer (dan trigger notifikasi kabar penyaluran ke donatur jika `phase-12/task-05` aktif).
- Jika perlu perbaikan, admin wajib mengisi `revisionNote` dan mengembalikan ke status `REVISION_REQUIRED`.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/validations/organizer-lpj.ts`
- `src/features/distributions/services/organizer-lpj.ts`
- `src/app/(organizer)/organizer/pencairan/page.tsx`
- `src/components/organizer/lpj-submission-form.tsx`
- `src/app/admin/penyaluran/page.tsx`
- `tests/integration/organizer-lpj.test.ts`

## Acceptance Criteria
- [x] Organizer tidak dapat mengajukan LPJ untuk `Withdrawal` yang bukan miliknya atau belum `PAID`.
- [x] Approval admin secara atomik membuat `Distribution` dan `DistributionReport` serta mencatat `AuditLog`.
- [x] Validasi kepemilikan & sanitasi rich text diterapkan di server.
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
Fitur ini secara langsung membantu meningkatkan KPI *persentase program aktif yang memiliki laporan penyaluran*.
