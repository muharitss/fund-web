# Task: Halaman Kampanye Personal Fundraiser (Peer-to-Peer)

## Metadata
- Phase: 14
- Dependensi: phase-6/task-06, phase-3/task-02
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Mengembangkan fitur fundraiser agar relawan terverifikasi tidak hanya menyebarkan tautan referral, tetapi juga bisa membuat **Halaman Kampanye Personal** (*peer-to-peer fundraising*) dengan cerita ajakan dan target pribadi, sambil tetap menyalurkan **100% dana ke program induk tanpa komisi**.

## Ruang Lingkup
- Perluasan `FundraiserReferral`: `customTitle?`, `personalStory?`, `personalTarget? Decimal(15,2)`, `isPublished Boolean @default(true)`.
- Rute publik kampanye personal `/program/[slug]/f/[code]` (mobile-only `max-w-[430px]`).
- Form kustomisasi kampanye personal di `/akun/fundraiser`.
- Integrasi referral otomatis saat donatur menekan *"Donasi lewat kampanye ini"* menuju `/donasi/[programId]` + atribusi tetap menggunakan `FundraiserAttribution`.

## Di Luar Ruang Lingkup
- Komisi, cashback, atau pencairan dana langsung ke rekening fundraiser (tetap dilarang keras oleh `prd.md` & `AGENTS.md`).

## Detail Spesifikasi
**Aturan Produk & Keamanan**
- `personalStory` & `customTitle` wajib disanitasi (plain text/safe text) dan dibatasi panjangnya (mis. judul maks 100 char, cerita maks 600 char).
- Halaman `/program/[slug]/f/[code]` menampilkan:
  - Identitas relawan (`FundraiserProfile.displayName`) + keterangan *"Menggalang dana untuk program resmi <Nama Program>"*.
  - Progress bar capaian fundraiser (agregasi donasi `PAID` teratribusi pada `referralId` tersebut) vs `personalTarget` (jika diset).
  - Tautan transparan ke halaman program induk `/program/[slug]` dan tombol CTA donasi yang menjaga atribusi `ref=code`.
- Admin dapat menonaktifkan kampanye personal jika ditemukan konten ajakan yang tidak sesuai.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/validations/fundraiser.ts`
- `src/features/fundraisers/services/personal-campaign.ts`
- `src/app/(public)/program/[slug]/f/[code]/page.tsx`
- `src/components/fundraiser/fundraiser-dashboard.tsx`
- `src/app/admin/fundraiser/page.tsx`
- `tests/integration/fundraiser-personal-campaign.test.ts`

## Acceptance Criteria
- [x] Dana donasi dari halaman kampanye personal masuk ke `Program` induk yang sah dan tercatat atribusinya.
- [x] Tidak ada fitur komisi, fee, atau pencairan ke fundraiser.
- [x] Konten teks personal disanitasi dan dapat dimoderasi admin.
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
Pastikan halaman `/program/[slug]/f/[code]` tetap memiliki OpenGraph metadata yang menarik untuk pratinjau WhatsApp/media sosial.
