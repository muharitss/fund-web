# Task: Dashboard Akun

## Metadata
- Phase: 5
- Dependensi: phase-1/task-06, phase-2/task-08, phase-3/task-07
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Halaman `/akun` dengan dua kondisi: guest (ajakan masuk/daftar) dan user login (dashboard).

## Ruang Lingkup
- Guest state.
- Logged-in state: header profil, kartu ringkasan (task-02), 4 kategori donasi, statistik, riwayat singkat, rekomendasi (task-04).
- Tombol WhatsApp melayang dan tombol AI Assistant melayang.

## Di Luar Ruang Lingkup
- Isi ringkasan dan rekomendasi (task-02, task-04), chat AI (phase-8).

## Detail Spesifikasi
**Guest**: ilustrasi/ikon sederhana, teks manfaat akun, tombol Masuk dan Daftar, serta tautan "Donasi tanpa akun" ke `/program`. Tanpa data pribadi.

**Logged-in**
- Header: avatar, nama, email, tombol keluar.
- Slot kartu ringkasan donasi (task-02).
- 4 kategori: Al-Qur'an, Sedekah, Wakaf, Zakat, masing-masing menaut ke daftar program/halaman terkait.
- Statistik singkat: jumlah donasi berhasil, jumlah program didukung.
- Riwayat terbaru (maks 3) + tautan "Lihat semua" ke `/akun/riwayat`.
- Slot rekomendasi.
- Role `ORGANIZER`/`FUNDRAISER`/`ADMIN` melihat pintasan ke dashboard masing-masing (hanya jika role sesuai, dicek server-side).
- Tombol WhatsApp hanya tampil jika nomor ada di site settings (tanpa tombol palsu); tombol AI Assistant tampil sebagai pintu ke chat (phase-8); sebelum phase-8 selesai, jangan tampilkan tombol yang tidak berfungsi.
- Skeleton, error state.
- Tombol floating tidak menutupi bottom nav dan tetap dalam container 430px.

## File yang Akan Dibuat/Diubah
- `src/app/(user)/akun/page.tsx`
- `src/components/account/{guest-state.tsx,account-header.tsx,category-grid.tsx,stats.tsx,floating-actions.tsx}`
- `tests/integration/account-page.test.ts`

## Acceptance Criteria
- [x] Guest dan user login melihat tampilan berbeda yang benar.
- [x] Tidak ada data pribadi bocor ke guest.
- [x] Pintasan role hanya untuk role yang sesuai.
- [x] Tombol hanya muncul jika fungsinya tersedia.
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
Tombol AI diaktifkan di phase-8/task-04.