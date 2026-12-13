# Task: Asset Config (Cloudinary)

## Metadata
- Phase: 10
- Dependensi: phase-10/task-01
- Estimasi: S
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Konfigurasi Cloudinary production untuk gambar publik dan dokumen privat, termasuk transformasi, batas, dan aturan keamanan.

## Ruang Lingkup
- Struktur folder dan pengaturan akun.
- Konfigurasi `next/image` untuk domain Cloudinary.
- Verifikasi akses privat.

## Di Luar Ruang Lingkup
- Migrasi aset lama.

## Detail Spesifikasi
- Folder terpisah per jenis: `programs/`, `updates/`, `articles/`, `avatars/`, `branding/` (publik) dan `private/verification/`, `private/withdrawal-proofs/` (privat).
- Aset privat memakai tipe `authenticated`/`private`; akses hanya lewat signed URL berumur pendek dari endpoint server dengan pengecekan izin (sudah dibuat di phase-6/task-01 dan phase-7/task-05); verifikasi bahwa URL publik tidak dapat membuka aset privat.
- Pembatasan akun: format yang diizinkan, ukuran maks, dan (jika tersedia) moderasi/pembatasan transformasi tak bertanda tangan.
- Transformasi gambar: `f_auto`, `q_auto`, lebar responsif untuk cover program/artikel (via loader `next/image` atau URL transformasi); hindari transformasi tak terbatas dari input pengguna.
- `next.config.ts`: `images.remotePatterns` hanya untuk host Cloudinary milik akun (sertakan `cloud_name`).
- Strategi penghapusan: saat aset diganti, hapus aset lama; saat program/artikel diarsipkan, aset dipertahankan; aset dokumen identitas dihapus sesuai kebijakan retensi lembaga.
- Fallback tetap berfungsi jika Cloudinary tidak tersedia (placeholder lokal).
- Kredensial: API secret hanya server; preset unsigned tidak dipakai untuk dokumen privat.

## File yang Akan Dibuat/Diubah
- `next.config.ts`, `src/lib/cloudinary/*`
- `docs/assets.md`
- `tests/integration/private-asset-access.test.ts`

## Acceptance Criteria
- [x] Aset privat tidak bisa diakses tanpa signed URL yang sah.
- [x] Aset publik dioptimasi dan dimuat lewat `next/image`.
- [x] Hanya host Cloudinary yang diizinkan di `remotePatterns`.
- [x] Fallback gambar berfungsi.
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
Butuh akun Cloudinary production dan keputusan retensi dokumen identitas dari lembaga.