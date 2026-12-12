# Task: Fundraiser Application

## Metadata
- Phase: 6
- Dependensi: phase-1/task-06, phase-5/task-01
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
User dapat mengajukan diri sebagai fundraiser; admin menyetujui atau menolak. Tanpa komisi atau reward di MVP.

## Ruang Lingkup
- Model `FundraiserApplication` dan `FundraiserProfile`.
- Halaman `/akun/fundraiser` (formulir dan status).
- Halaman admin `/admin/fundraiser` (review).

## Di Luar Ruang Lingkup
- Referral dan atribusi (task-06).
- Komisi, reward, atau pembayaran ke fundraiser (dilarang di MVP).

## Detail Spesifikasi
**FundraiserApplication**: `id`, `userId`, `motivation` (20–500), `socialMediaUrl?`, `status` (`PENDING | APPROVED | REJECTED`), `rejectionReason?`, `reviewedById?`, `reviewedAt?`, timestamps. Satu aplikasi `PENDING` per user pada satu waktu.

**FundraiserProfile**: `id`, `userId` unik, `displayName`, `referralCode` unik, `isActive`, timestamps. Dibuat saat disetujui.

**Aturan**
- Hanya user login; user yang sudah fundraiser tidak bisa mengajukan lagi.
- Persetujuan dalam satu `$transaction`: status `APPROVED`, buat `FundraiserProfile` dengan `referralCode` acak yang unik (huruf besar dan angka, 8 karakter, tanpa karakter ambigu), ubah role menjadi `FUNDRAISER` **hanya jika** role sebelumnya `USER` (jangan menurunkan `ORGANIZER/ADMIN`; jika role tunggal tidak cukup, catat kebutuhan multi-role di laporan dan **jangan menebak** desain baru).
- Penolakan wajib alasan; user boleh mengajukan ulang setelah jeda (konstanta konfigurasi).
- Audit log dan notifikasi.
- Teks UI tidak menjanjikan komisi atau imbalan.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/app/(user)/akun/fundraiser/page.tsx`, `src/app/admin/fundraiser/page.tsx`
- `src/features/fundraisers/services/{apply.ts,review-application.ts,generate-referral-code.ts}`
- `tests/unit/referral-code.test.ts`, `tests/integration/fundraiser-application.test.ts`

## Acceptance Criteria
- [x] Pengajuan, persetujuan, dan penolakan berfungsi.
- [x] Referral code unik dan tidak ambigu.
- [x] Role tidak turun akibat persetujuan.
- [x] Non-admin tidak bisa mereview.
- [x] Tidak ada teks atau field komisi.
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
Masalah multi-role (user yang organizer sekaligus fundraiser) adalah keputusan arsitektur; angkat ke pemilik produk bila ditemukan konflik.