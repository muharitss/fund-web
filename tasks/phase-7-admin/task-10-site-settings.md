# Task: Site Settings

## Metadata
- Phase: 7
- Dependensi: phase-7/task-01, phase-2/task-06
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Admin mengelola informasi lembaga yang tampil di footer, drawer, dan halaman Tentang.

## Ruang Lingkup
- Halaman `/admin/pengaturan`.
- Form per kelompok: Lembaga, Kontak, Media Sosial, Legalitas.
- Revalidasi cache setelah simpan.

## Di Luar Ruang Lingkup
- Pengaturan pembayaran (kredensial dikelola lewat environment, bukan UI).
- Konfigurasi zakat (sudah di phase-4/task-02).

## Detail Spesifikasi
- Menulis ke `SiteSetting` (kunci pada phase-2/task-06) dengan `updatedById`.
- Validasi: nama lembaga wajib; email valid; nomor WhatsApp format Indonesia dinormalisasi ke angka internasional; URL harus `https://`; media sosial opsional.
- Logo: unggah Cloudinary (jpeg/png/webp/svg dibatasi, maks 1 MB) atau URL; tanpa Cloudinary, gunakan input URL atau nonaktifkan dengan penjelasan.
- **Legalitas**: daftar item `{label, number, isPlaceholder}`. Admin wajib mencentang "Data ini benar dan sah" untuk menyimpan item dengan `isPlaceholder=false`. Item placeholder tetap berlabel "Contoh/Demo" di publik. Sistem tidak menyediakan nilai bawaan yang tampak seperti legalitas nyata.
- Setelah simpan: `revalidateTag("site-settings")` dan audit log (before/after, tanpa data rahasia).
- Hanya `ADMIN`.
- Tombol "Lihat di situs" hanya membuka halaman tentang yang berfungsi.

## File yang Akan Dibuat/Diubah
- `src/app/admin/pengaturan/page.tsx`
- `src/features/settings/services/update-site-settings.ts`
- `src/lib/validations/site-settings.ts`
- `tests/integration/site-settings.test.ts`, `tests/unit/phone-normalize.test.ts`

## Acceptance Criteria
- [x] Perubahan tampil di footer, drawer, dan Tentang setelah simpan.
- [x] Validasi format kontak dan URL berfungsi.
- [x] Legalitas non-placeholder butuh konfirmasi eksplisit.
- [x] Perubahan tercatat di audit log.
- [x] Non-admin ditolak.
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
Data legalitas asli diisi oleh lembaga, bukan oleh agent.