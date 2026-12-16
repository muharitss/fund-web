# Task: Halaman Profil Publik Penyelenggara / Lembaga

## Metadata
- Phase: 11
- Dependensi: phase-2/task-03, phase-6/task-01, phase-6/task-03
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menyediakan halaman profil publik penyelenggara program (`/lembaga/[id]`) agar donatur dapat memeriksa rekam jejak, status verifikasi, dan portofolio program dari organizer terverifikasi.

## Ruang Lingkup
- Service read-only profil publik `OrganizerProfile` beserta statistik dan daftar program publiknya.
- Halaman `/lembaga/[id]` (mobile-only `max-w-[430px]`).
- Menjadikan kartu *"Penyelenggara Program"* di `/program/[slug]` dapat diklik menuju profil publik lembaga.

## Di Luar Ruang Lingkup
- Menampilkan `VerificationDocument` (dokumen identitas/legalitas tetap privat milik organizer & admin).
- Menampilkan nomor rekening pencairan (`Withdrawal.bankName`, `accountNumber`).

## Detail Spesifikasi
**Aturan Akses & Data**
- Hanya `OrganizerProfile` dengan `verificationStatus === VerificationStatus.APPROVED` yang dapat diakses secara publik (status lain → `notFound()`).
- Informasi yang ditampilkan:
  - Logo, nama penyelenggara, tipe (`Individu` / `Lembaga`), badge *"Terverifikasi"* beserta tanggal verifikasi (`verifiedAt`).
  - Deskripsi, alamat ringkas (kota/wilayah), dan tautan website resmi (divalidasi aman `http/https`).
  - Statistik: jumlah program aktif/selesai, total donatur terhimpun, total laporan penyaluran terpublikasi.
  - Tab/daftar program yang dikelola penyelenggara tersebut.

## File yang Akan Dibuat/Diubah
- `src/features/organizers/services/get-public-organizer.ts`
- `src/app/(public)/lembaga/[id]/page.tsx`
- `src/app/(public)/program/[slug]/page.tsx`
- `tests/integration/public-organizer.test.ts`

## Acceptance Criteria
- [x] Organizer yang belum `APPROVED` mengembalikan 404 pada rute publik.
- [x] Tidak ada dokumen verifikasi privat atau nomor telepon pribadi sensitif yang bocor tanpa izin.
- [x] Kartu penyelenggara di `/program/[slug]` mengarah ke `/lembaga/[id]`.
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
Jika ingin slug ramah SEO di kemudian hari, boleh tambahkan kolom `slug` unik opsional pada `OrganizerProfile` atau tetap gunakan `id` terlebih dahulu.
