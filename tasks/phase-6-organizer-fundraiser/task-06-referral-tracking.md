# Task: Referral Tracking

## Metadata
- Phase: 6
- Dependensi: phase-6/task-05, phase-3/task-05, phase-2/task-03
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Fundraiser mendapat tautan referral unik per program, dan donasi dari tautan itu teratribusi dengan benar tanpa menggandakan transaksi.

## Ruang Lingkup
- Model `FundraiserReferral` dan `FundraiserAttribution`.
- Penyimpanan `?ref=` dan pengaitan saat donasi dibuat.
- Dashboard fundraiser `/akun/fundraiser` (statistik, daftar program, tautan).

## Di Luar Ruang Lingkup
- Komisi atau pembayaran ke fundraiser.

## Detail Spesifikasi
**Model**
- `FundraiserReferral`: `id`, `fundraiserId`, `programId`, `code` (unik, atau gabungan `referralCode` fundraiser + program), `clickCount Int @default(0)`, timestamps. Unik (`fundraiserId`, `programId`).
- `FundraiserAttribution`: `id`, `donationId` **unik**, `referralId`, `createdAt`. Unik pada `donationId` agar satu donasi hanya teratribusi sekali.

**Alur**
1. Tautan: `/program/[slug]?ref=<kode>`.
2. Saat halaman dibuka dengan `ref`, validasi kode ada dan aktif, simpan di cookie `httpOnly`/`SameSite=Lax` (masa berlaku 7 hari) dan naikkan `clickCount` (dibatasi, tidak dihitung ulang tiap refresh dari sesi yang sama).
3. Saat `POST /api/donations`, server membaca cookie, memvalidasi bahwa referral cocok dengan **program yang sedang didonasikan**, lalu menyimpan `fundraiserReferralId` pada donasi. Nilai referral dari body request tidak dipercaya.
4. Fundraiser tidak boleh teratribusi pada donasinya sendiri (`donation.userId === fundraiser.userId` → tidak diatribusikan).
5. Atribusi final dibuat/dikonfirmasi saat donasi menjadi `PAID` (di pipeline webhook), idempotent lewat unique `donationId`.

**Dashboard fundraiser**
- Total donasi `PAID` teratribusi, jumlah donatur, jumlah klik, daftar program yang didukung dengan tautan salin dan bagikan.
- Memilih program dari daftar program aktif untuk membuat tautan.
- Donatur anonim tetap anonim; tidak menampilkan data kontak donatur.
- Total atribusi tidak pernah melebihi total donasi `PAID` yang valid.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/fundraisers/services/{track-referral.ts,attribute-donation.ts,get-fundraiser-stats.ts}`
- `src/app/(user)/akun/fundraiser/page.tsx`
- `src/features/donations/services/create-donation.ts`
- `src/features/payments/services/process-payment-event.ts`
- `tests/integration/referral-attribution.test.ts` (kode tidak valid, program tidak cocok, duplikat webhook, self-referral)

## Acceptance Criteria
- [ ] Donasi dari tautan referral teratribusi ke fundraiser yang benar.
- [ ] Webhook ganda tidak menggandakan atribusi.
- [ ] Referral untuk program berbeda tidak teratribusi.
- [ ] Self-referral tidak teratribusi.
- [ ] Statistik hanya menghitung `PAID`.
- [ ] Lint, typecheck, test lulus.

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
Cookie referral termasuk data pelacakan; tambahkan penjelasan singkat di halaman Tentang/kebijakan privasi bila ada.