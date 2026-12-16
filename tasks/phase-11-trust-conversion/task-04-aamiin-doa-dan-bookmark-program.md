# Task: Interaksi "Aamiin" Doa & Bookmark Program

## Metadata
- Phase: 11
- Dependensi: phase-2/task-01, phase-2/task-03, phase-5/task-01
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menambahkan interaksi tombol **"Aamiin"** pada doa donatur yang sudah disetujui (`APPROVED`) serta fitur **Simpan / Bookmark Program** bagi user login agar keterlibatan dan retensi donatur meningkat.

## Ruang Lingkup
- Skema `amenCount` + deduplikasi `PrayerAmen` untuk tombol "Aamiin".
- Skema `ProgramBookmark` untuk menyimpan program favorit user.
- UI tombol "Aamiin" pada `PrayerList` (beranda) dan tab Doa di `ProgramTabs`.
- UI tombol simpan program di detail program + daftar *"Program Tersimpan"* di `/akun`.

## Di Luar Ruang Lingkup
- Komentar bebas publik pada program atau doa.
- Mengubah alur moderasi doa admin (`PrayerStatus`).

## Detail Spesifikasi
**Interaksi "Aamiin" pada Doa**
- Model `DonationPrayer`: tambah kolom `amenCount Int @default(0)`.
- Model `PrayerAmen`: `id`, `prayerId`, `userId?`, `visitorHash?`, `createdAt`, dengan constraint unik `[prayerId, userId]` dan `[prayerId, visitorHash]` agar satu pengguna/perangkat tidak menggandakan hitungan berkali-kali.
- Hanya doa berstatus `APPROVED` yang boleh diaminkan.
- Endpoint/action menggunakan transaksi atomik untuk insert `PrayerAmen` + increment `amenCount` (dan mendukung toggle batal jika user ingin menarik, atau idempotent).
- Jika doa memiliki `donation.userId`, buat notifikasi agregat ringan (mis. milestone kelipatan 5 atau pertama kali diaminkan) agar tidak spam tabel `Notification`.

**Bookmark Program**
- Model `ProgramBookmark`: `id`, `userId`, `programId`, `createdAt`, unique `[userId, programId]`.
- Khusus user terautentikasi (jika guest menekan bookmark, tampilkan prompt singkat menuju `/masuk`).
- Halaman/seksi daftar program tersimpan di `/akun/tersimpan` atau kartu ringkas di `/akun`.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/prayers/services/amen-prayer.ts`
- `src/features/programs/services/bookmark-program.ts`
- `src/app/api/prayers/[id]/amen/route.ts`
- `src/app/api/programs/[id]/bookmark/route.ts`
- `src/components/public/prayer-list.tsx`
- `src/components/program/program-tabs.tsx`
- `src/app/(public)/program/[slug]/page.tsx`
- `src/app/(user)/akun/tersimpan/page.tsx`
- `tests/integration/prayer-amen-bookmark.test.ts`

## Acceptance Criteria
- [x] Doa `PENDING`/`REJECTED` tidak bisa diaminkan.
- [x] Satu user/visitor tidak dapat menggandakan `amenCount` secara berulang pada doa yang sama.
- [x] Bookmark program persisten untuk user login dan tampil di `/akun/tersimpan`.
- [x] Touch target tombol minimal 44px dan bebas horizontal overflow di 375px/430px.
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
Gunakan ikon Lucide React (`Heart` / `Bookmark`); dilarang menggunakan emoji sebagai ikon UI.
