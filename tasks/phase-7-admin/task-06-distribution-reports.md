# Task: Distribution Reports (Penyaluran)

## Metadata
- Phase: 7
- Dependensi: phase-7/task-05
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Mencatat penyaluran dana ke penerima manfaat dan mempublikasikan laporan penyaluran secara transparan, konsisten dengan data keuangan.

## Ruang Lingkup
- Model `Distribution` dan `DistributionReport`.
- Pencatatan penyaluran oleh admin (dan organizer untuk programnya, jika diputuskan).
- Halaman admin `/admin/penyaluran`.
- Tampilan laporan di detail program (tab atau seksi "Laporan Penyaluran").

## Di Luar Ruang Lingkup
- Penyaluran zakat ke mustahik per orang (di luar MVP; hanya laporan agregat zakat bila diperlukan).
- Sertifikat atau dokumen audit eksternal.

## Detail Spesifikasi
**Distribution**: `id`, `programId`, `withdrawalId?`, `amount Decimal(15,2)`, `distributedAt`, `recipientDescription` (deskripsi umum, bukan data pribadi), `description`, `fundType` (`DONATION` default), `createdById`, `isDemo`, timestamps.

**DistributionReport**: `id`, `programId`, `title`, `summary`, `periodStart`, `periodEnd`, `totalDistributed Decimal` (dihitung dari `Distribution` terkait, bukan diisi manual), `status` (`DRAFT | PUBLISHED`), `publishedAt?`, `attachmentUrls Json?`, `isDemo`, timestamps.

**Aturan konsistensi**
- `Σ Distribution(program)` tidak boleh melebihi `Σ pencairan PAID` program tersebut; pelanggaran ditolak di server dalam transaction.
- Laporan hanya bisa memuat penyaluran milik program yang sama dan dalam periode laporan.
- `totalDistributed` laporan dihitung dari penyaluran, tidak diketik manual.
- Laporan `PUBLISHED` tidak diubah; koreksi lewat laporan revisi (versi baru) dengan catatan, tercatat di audit log.
- Foto/dokumen laporan tidak boleh memuat data pribadi penerima tanpa persetujuan; tampilkan pengingat di form.
- Data demo ditandai `isDemo` dan diberi label "Contoh/Demo" di UI publik.
- Hanya `ADMIN` yang mempublikasikan.

**Publik**: tab "Laporan Penyaluran" di detail program menampilkan ringkasan (terkumpul, dicairkan, disalurkan) dan daftar laporan `PUBLISHED`. Tidak ada klaim "terverifikasi audit" kecuali ada datanya.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/distributions/services/{create-distribution.ts,create-report.ts,publish-report.ts}`
- `src/app/admin/penyaluran/page.tsx`, `src/app/admin/penyaluran/[id]/page.tsx`
- `src/components/program/distribution-report-list.tsx`
- `tests/integration/distribution.test.ts` (batas pencairan, program berbeda, laporan terbit tak bisa diubah)

## Acceptance Criteria
- [x] Penyaluran melebihi total pencairan `PAID` ditolak.
- [x] `totalDistributed` selalu hasil hitung dari penyaluran.
- [x] Laporan terbit tidak bisa diedit langsung.
- [x] Laporan publik hanya menampilkan status `PUBLISHED`.
- [x] Data demo berlabel jelas.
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
Apakah organizer boleh mencatat penyaluran sendiri atau hanya admin adalah keputusan produk; default task ini: hanya admin. Angkat jika perlu diubah.