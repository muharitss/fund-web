# Task: Lacak & Klaim Riwayat Donasi Guest

## Metadata
- Phase: 11
- Dependensi: phase-3/task-02, phase-3/task-06, phase-4/task-05
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Memungkinkan donatur/muzakki guest melacak status transaksinya secara mandiri tanpa login serta mengklaim riwayat transaksi guest ke akun terdaftar jika mendaftar dengan email yang sama.

## Ruang Lingkup
- Halaman publik `/donasi/lacak` (untuk mencari transaksi `Donation` atau `ZakatTransaction` via `orderId` + verifikasi kontak).
- Tautan akses dari sidebar drawer kanan (`src/config/navigation.ts`) dan footer publik.
- Alur klaim transaksi guest (`userId: null`) ke akun `User` saat/setelah pendaftaran dengan email yang terverifikasi.

## Di Luar Ruang Lingkup
- Mengubah kewajiban guest donation (donasi wajib tetap bisa tanpa login).
- Mengklaim transaksi milik user lain (`userId !== null`).

## Detail Spesifikasi
**Pelacakan Guest (`/donasi/lacak`)**
- Input form: `orderId` dan **verifikasi kepemilikan ringan** (email atau 4 digit terakhir nomor WhatsApp yang dipakai saat transaksi).
- Jika cocok, arahkan ke `/donasi/status/[orderId]` atau `/zakat/status/[orderId]` (atau tampilkan ringkasan status yang aman tanpa membocorkan data sensitif penuh jika verifikasi gagal).
- Rate limit ketat pada endpoint/action pencarian untuk mencegah brute-force `orderId`.

**Klaim Riwayat ke Akun**
- Hanya berlaku untuk transaksi `Donation` dan `ZakatTransaction` yang `userId === null` dan `donorEmail`/`muzakkiEmail` cocok (case-insensitive) dengan email akun `User` yang telah **terverifikasi** (`emailVerified !== null` atau verifikasi kepemilikan via token email).
- Eksekusi klaim di dalam `prisma.$transaction`:
  - Update `userId` hanya pada baris dengan `userId: null`.
  - Catat `AuditLog` (`action: "GUEST_TRANSACTIONS_CLAIMED"`) beserta daftar ID transaksi yang ditautkan.
- Tampilkan banner di `/akun/riwayat` jika ada transaksi guest dengan email terverifikasi yang siap ditautkan.

## File yang Akan Dibuat/Diubah
- `src/lib/validations/donation-lookup.ts`
- `src/features/donations/services/lookup-guest-transaction.ts`
- `src/features/donations/services/claim-guest-transactions.ts`
- `src/app/(public)/donasi/lacak/page.tsx`
- `src/components/donation/guest-lookup-form.tsx`
- `src/components/account/claim-history-banner.tsx`
- `src/config/navigation.ts` (tautan di drawer kanan, bukan bottom nav)
- `tests/integration/guest-lookup-claim.test.ts`

## Acceptance Criteria
- [ ] Guest dapat melacak status donasi/zakat memakai `orderId` dan kontak yang cocok.
- [ ] Pencarian dilindungi rate limit dan tidak membocorkan PII bila verifikasi tidak cocok.
- [ ] Transaksi yang sudah memiliki `userId` tidak pernah bisa diambil alih akun lain.
- [ ] Bottom navigation tetap tepat 4 menu.
- [ ] Lint, typecheck, test terkait lulus.

## Checklist Pengerjaan
- [ ] Baca prd.md, agents.md, dan task dependensi
- [ ] Periksa implementasi yang ada
- [ ] Buat rencana
- [ ] Implementasi
- [ ] Lint
- [ ] Typecheck
- [ ] Test terkait
- [ ] Perbaiki error
- [ ] Laporkan hasil

## Catatan
Jangan pernah membolehkan klaim otomatis tanpa email terverifikasi agar tidak terjadi pengambilalihan riwayat donasi orang lain.
