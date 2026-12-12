# Task: Seed Site Settings

## Metadata
- Phase: 9
- Dependensi: phase-2/task-06
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Seed pengaturan lembaga demo yang jelas fiktif untuk footer, drawer, dan halaman Tentang.

## Ruang Lingkup
- Semua kunci `SiteSetting` yang dipakai aplikasi.

## Di Luar Ruang Lingkup
- Data lembaga nyata.

## Detail Spesifikasi
- Kunci: nama lembaga demo, deskripsi, logo (aset lokal), alamat contoh, WhatsApp, email, website, Instagram, Facebook, YouTube, TikTok, `legal.items`.
- Nama lembaga: "Lembaga Demo Fund & Zakat" atau serupa yang jelas fiktif; alamat generik (tanpa alamat nyata orang/lembaga).
- Kontak memakai nilai contoh yang aman: email domain `.test`/`example`; nomor WhatsApp **tidak boleh milik pihak nyata** (gunakan pola jelas fiktif dan catat bahwa tombol WhatsApp akan mengarah ke nomor contoh; atau kosongkan agar tombol tidak tampil).
- URL media sosial: gunakan `https://example.com/...` atau kosongkan.
- `legal.items`: hanya item dengan `isPlaceholder: true` dan label seperti "Nomor izin (CONTOH)"; **jangan memakai format nomor yang tampak seperti legalitas nyata** sebagai klaim.
- Idempotent (`upsert` per `key`).
- Seed production tidak menanamkan data demo ini; lembaga mengisinya lewat admin.

## File yang Akan Dibuat/Diubah
- `prisma/seed/site-settings.ts`
- `public/images/seed/logo-demo.svg`
- `tests/integration/seed-site-settings.test.ts`

## Acceptance Criteria
- [ ] Semua kunci terisi atau sengaja kosong agar tombol tidak tampil.
- [ ] Legalitas berlabel placeholder/demo.
- [ ] Tidak ada data kontak atau legalitas yang tampak nyata.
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
Tidak ada.