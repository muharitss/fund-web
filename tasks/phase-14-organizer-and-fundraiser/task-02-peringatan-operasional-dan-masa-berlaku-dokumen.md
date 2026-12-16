# Task: Peringatan Operasional Organizer & Masa Berlaku Dokumen

## Metadata
- Phase: 14
- Dependensi: phase-6/task-03, phase-6/task-04, phase-7/task-05
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menambahkan sistem peringatan proaktif di portal Organizer dan Admin terkait deadline program yang mendekat, keterlambatan kabar/LPJ setelah pencairan, serta masa berlaku (`expiresAt`) dokumen legalitas organizer.

## Ruang Lingkup
- Kolom `expiresAt?` pada `VerificationDocument`.
- Service kalkulasi peringatan operasional untuk dashboard `/organizer`.
- Panel peringatan dokumen mendekati/melewati kedaluwarsa di `/admin/organizer`.

## Di Luar Ruang Lingkup
- Penghapusan otomatis program/dokumen yang sudah terbit.

## Detail Spesifikasi
**Peringatan di Dashboard Organizer (`/organizer`)**
- Tampilkan kartu peringatan prioritas bila ada:
  1. Program `ACTIVE` dengan `endDate` ≤ 7 hari lagi.
  2. `Withdrawal` berstatus `PAID` > 14 hari yang belum memiliki `ProgramUpdate` atau LPJ baru setelah tanggal pencairan.
  3. Dokumen verifikasi yang akan kedaluwarsa dalam ≤ 30 hari atau sudah kedaluwarsa.

**Manajemen Masa Berlaku di Admin (`/admin/organizer/[id]`)**
- Admin dapat mengisi/memperbarui tanggal `expiresAt` saat memverifikasi dokumen legalitas lembaga (`LEGAL_DOC` / `ID_CARD`).
- Filter status dokumen kedaluwarsa di daftar organizer admin + opsi meminta pembaruan dokumen ke organizer (mengirim `Notification`).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/organizers/services/get-organizer-alerts.ts`
- `src/app/(organizer)/organizer/page.tsx`
- `src/app/admin/organizer/[id]/page.tsx`
- `src/components/admin/organizer-review-panel.tsx`
- `tests/integration/organizer-operational-alerts.test.ts`

## Acceptance Criteria
- [x] Peringatan di `/organizer` akurat sesuai status program, pencairan, dan dokumen.
- [x] Admin dapat menandai masa berlaku dokumen dan mengirim permintaan pembaruan ke organizer.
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
Gunakan zona waktu `Asia/Jakarta` saat menampilkan tanggal kedaluwarsa ke organizer dan admin.
