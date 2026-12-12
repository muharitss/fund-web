# Task: Verification (Organizer)

## Metadata
- Phase: 6
- Dependensi: phase-6/task-01, phase-1/task-06
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Alur verifikasi organizer: organizer mengajukan, admin meninjau, lalu menyetujui atau menolak dengan alasan.

## Ruang Lingkup
- Pengajuan verifikasi oleh organizer.
- Halaman admin `/admin/organizer` (daftar dan detail review).
- Persetujuan dan penolakan.
- Notifikasi dasar (model `Notification`).

## Di Luar Ruang Lingkup
- Review program (phase-7/task-02).
- Pengiriman email (belum ada layanan email).

## Detail Spesifikasi
- Pengajuan: `DRAFT/REJECTED → SUBMITTED`; syarat profil lengkap dan minimal satu dokumen `ID_CARD` (atau sesuai keputusan pemilik produk).
- Admin melihat profil dan dokumen lewat signed URL berumur pendek; setiap pembukaan dokumen dicatat di audit log.
- **Setujui**: dalam satu `$transaction`: `verificationStatus = APPROVED`, set `verifiedAt/verifiedById`, ubah `User.role` menjadi `ORGANIZER` (kecuali sudah `ADMIN`), tulis audit log, buat `Notification`.
- **Tolak**: wajib `rejectionReason` (min 10 karakter); status `REJECTED`; organizer bisa merevisi lalu mengajukan ulang.
- Cabut verifikasi (opsional): admin bisa mengubah ke `REJECTED/SUSPENDED` dengan alasan; program aktif milik organizer itu tidak otomatis dihapus, tetapi admin diberi peringatan dan keputusan dicatat. Catat pilihan di laporan.
- Hanya `ADMIN` (guard server-side). Admin tidak bisa memverifikasi dirinya sendiri sebagai organizer tanpa catatan audit.
- `Notification`: `id`, `userId`, `type`, `title`, `body`, `readAt?`, `createdAt`; tampil sederhana di akun (lonceng atau daftar), tanpa email.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi (`Notification`)
- `src/features/organizers/services/{submit-verification.ts,review-organizer.ts}`
- `src/app/admin/organizer/page.tsx`, `src/app/admin/organizer/[id]/page.tsx`
- `src/features/notifications/services/*`
- `tests/integration/organizer-verification.test.ts`

## Acceptance Criteria
- [x] Persetujuan mengubah status dan role secara atomik.
- [x] Penolakan wajib alasan dan bisa diajukan ulang.
- [x] Non-admin tidak bisa memanggil aksi review.
- [x] Akses dokumen oleh admin tercatat.
- [x] Notifikasi dibuat.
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
Task ini menyediakan shell admin untuk organizer; menu admin lengkap dibangun di phase-7.