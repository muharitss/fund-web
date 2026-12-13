# Task: Seed Site Settings

## Metadata
- Phase: 9
- Dependensi: phase-2/task-06
- Estimasi: S
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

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
- [x] Semua kunci terisi atau sengaja kosong agar tombol tidak tampil.
- [x] Legalitas berlabel placeholder/demo.
- [x] Tidak ada data kontak atau legalitas yang tampak nyata.
- [x] Lint, typecheck, test lulus (eksekusi DB langsung menunggu PostgreSQL lokal).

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
Tidak ada.