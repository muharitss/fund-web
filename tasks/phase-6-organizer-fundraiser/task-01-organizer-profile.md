# Task: Organizer Profile

## Metadata
- Phase: 6
- Dependensi: phase-1/task-06, phase-5/task-05
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Pengguna dapat mendaftar sebagai organizer, mengisi profil lembaga/individu, dan mengunggah dokumen identitas yang disimpan secara privat.

## Ruang Lingkup
- Model `OrganizerProfile` dan `VerificationDocument`.
- Halaman `/organizer/daftar` dan `/organizer/profil`.
- Unggah dokumen privat.

## Di Luar Ruang Lingkup
- Review dan persetujuan oleh admin (task-03).
- Pembuatan program (task-02).

## Detail Spesifikasi
**Enum**: `OrganizerType { INDIVIDUAL INSTITUTION }`, `VerificationStatus { DRAFT SUBMITTED APPROVED REJECTED }`.

**OrganizerProfile**
- `id`, `userId` unik, `type`, `name`, `description`, `phone`, `address`, `websiteUrl?`, `logoUrl?`, `logoPublicId?`, `verificationStatus @default(DRAFT)`, `rejectionReason?`, `verifiedAt?`, `verifiedById?`, timestamps.
- Index: `userId`, `verificationStatus`.

**VerificationDocument**
- `id`, `organizerId`, `docType` (`ID_CARD | LEGAL_DOC | SUPPORTING`), `storageKey` (public ID/key privat), `mimeType`, `sizeBytes`, `createdAt`.
- Jangan simpan nomor identitas (NIK, dsb.) dalam teks biasa kecuali ada kebutuhan yang diputuskan pemilik produk; dokumen cukup berupa berkas privat.

**Aturan**
- Dokumen identitas **tidak boleh publik**: pakai Cloudinary tipe `authenticated`/`private` atau penyimpanan privat lain; akses lewat endpoint server yang mengecek izin (pemilik atau admin) lalu menghasilkan signed URL berumur pendek.
- Validasi berkas: MIME (pdf, jpeg, png, webp), maks 5 MB per berkas, maks 5 berkas.
- Jika Cloudinary belum dikonfigurasi, form unggah dinonaktifkan dengan penjelasan jelas (tidak ada tombol palsu), dan pengajuan verifikasi tidak bisa dikirim.
- Pemilik hanya bisa mengubah profilnya sendiri; setelah `SUBMITTED`, data dikunci sampai ditolak atau disetujui.
- Role `ORGANIZER` baru diberikan oleh sistem saat admin menyetujui (task-03), bukan saat mendaftar.
- Pengajuan memicu audit log.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/app/(organizer)/organizer/daftar/page.tsx`, `src/app/(organizer)/organizer/profil/page.tsx`
- `src/features/organizers/services/*`
- `src/app/api/organizer/documents/route.ts`, `src/app/api/organizer/documents/[id]/route.ts`
- `src/lib/validations/organizer.ts`
- `tests/integration/organizer-profile.test.ts`, `tests/integration/document-access.test.ts`

## Acceptance Criteria
- [x] User bisa mengisi profil dan mengunggah dokumen.
- [x] Dokumen tidak bisa diakses lewat URL publik.
- [x] User lain tidak bisa melihat dokumen milik organizer lain.
- [x] Data terkunci setelah diajukan.
- [x] Role tidak berubah sebelum persetujuan admin.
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
- Butuh kredensial Cloudinary untuk uji unggah nyata.
- Kebijakan retensi dokumen identitas perlu diputuskan lembaga; catat sebagai pertanyaan terbuka di laporan.