# Task: Penyaluran Zakat Berbasis 8 Asnaf

## Metadata
- Phase: 13
- Dependensi: phase-7/task-06, phase-11/task-05
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menambahkan klasifikasi **8 Asnaf** (*Fakir, Miskin, Amil, Muallaf, Riqab, Gharimin, Fisabilillah, Ibnu Sabil*) pada pencatatan penyaluran dana zakat agar kepatuhan syariah penyaluran zakat dapat diaudit dan ditampilkan secara transparan kepada muzakki.

## Ruang Lingkup
- Enum `ZakatAsnaf` pada `prisma/schema.prisma` + kolom opsional `zakatAsnaf` pada `Distribution`.
- Validasi server-side: setiap `Distribution` dengan `fundType === FundType.ZAKAT` **wajib** memilih salah satu `ZakatAsnaf`.
- Form admin penyaluran (`/admin/penyaluran`) + visualisasi porsi 8 Asnaf di `/transparansi` dan `/admin/zakat`.

## Di Luar Ruang Lingkup
- Pencairan zakat otomatis oleh organizer eksternal tanpa persetujuan admin.

## Detail Spesifikasi
**Aturan Validasi**
- Jika `fundType === FundType.ZAKAT`, field `zakatAsnaf` wajib diisi (ditolak oleh Zod & service jika kosong).
- Jika `fundType === FundType.DONATION`, `zakatAsnaf` harus `null`.
- Agregasi publik di `/transparansi` menampilkan tabel/bar persentase penyaluran dana Zakat per golongan Asnaf beserta jumlah penerima manfaat jika dicatat.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/config/zakat.ts` (label & deskripsi ringkas 8 Asnaf dalam Bahasa Indonesia)
- `src/lib/validations/distribution.ts`
- `src/features/distributions/services/create-distribution.ts`
- `src/components/admin/distribution-admin-forms.tsx`
- `src/features/ledger/services/get-public-transparency.ts`
- `src/components/public/transparency-summary.tsx`
- `tests/unit/distribution-asnaf-validation.test.ts`
- `tests/integration/zakat-asnaf-distribution.test.ts`

## Acceptance Criteria
- [x] Penyaluran `FundType.ZAKAT` ditolak jika tidak mencantumkan `zakatAsnaf`.
- [x] Penyaluran `FundType.DONATION` tidak mencampur data Asnaf.
- [x] Ringkasan distribusi per 8 Asnaf tampil akurat di halaman transparansi publik & admin.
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
Pertimbangkan batasan hak amil secara operasional lembaga pada panduan input admin jika diperlukan sebagai catatan informasi.
