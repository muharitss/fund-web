# Task: Admin Dashboard

## Metadata
- Phase: 7
- Dependensi: phase-1/task-05, phase-1/task-06, phase-3/task-05
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Dashboard admin responsif desktop dengan navigasi lengkap dan halaman Overview yang menampilkan statistik platform.

## Ruang Lingkup
- Sidebar menu lengkap, header, breadcrumb.
- Halaman `/admin` (Overview).
- Komponen tabel, filter, dan dialog konfirmasi yang dipakai ulang di task admin lain.
- Proteksi akses `ADMIN`.

## Di Luar Ruang Lingkup
- Isi halaman menu lain (task berikutnya).

## Detail Spesifikasi
**Menu**: Overview, Program, Donasi, Zakat, Pengguna, Organizer, Fundraiser, Pencairan, Penyaluran, Moderasi Doa, Artikel, Knowledge Base AI, Pengaturan, Audit Log. Menu yang halamannya belum ada ditampilkan nonaktif dengan label "Segera", bukan tautan mati.

**Proteksi**: `layout.tsx` admin memanggil `requireRole("ADMIN")` di server; endpoint/aksi admin memanggil guard yang sama. Non-admin → redirect/403, tanpa membocorkan struktur halaman.

**Overview**
- Kartu: total donasi `PAID` (nominal dan jumlah), total zakat `PAID` (terpisah), program aktif, program menunggu review, organizer menunggu verifikasi, pencairan menunggu, doa menunggu moderasi.
- Tren 30 hari donasi harian (tabel atau grafik ringan).
- Daftar 5 transaksi terbaru dan 5 antrean review terlama.
- Semua angka dari agregasi DB atas transaksi `PAID`; tidak memakai data demo yang di-hardcode.
- Peringatan konsistensi: tampilkan indikator jika `Program.collectedAmount` tidak cocok dengan agregasi `PAID` (hanya baca, tidak mengubah).

**Komponen bersama** (`src/components/admin`): `DataTable` (sort, pagination server-side), `FilterBar`, `ConfirmDialog`, `StatusBadge`, `PageHeader`, `Breadcrumbs`.

**Tata letak**: sidebar tetap di layar ≥ lg, collapsible di bawahnya; konten lebar penuh dengan max-width wajar; tabel yang lebar scroll di dalam kontainernya sendiri.

## File yang Akan Dibuat/Diubah
- `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`
- `src/components/admin/*`
- `src/features/admin/services/get-overview.ts`
- `src/config/admin-navigation.ts`
- `tests/integration/admin-access.test.ts`, `tests/integration/admin-overview.test.ts`

## Acceptance Criteria
- [x] Non-admin tidak bisa mengakses halaman maupun aksi admin.
- [x] Overview menampilkan angka dari DB dan memisahkan zakat dari donasi.
- [x] Menu belum tersedia tidak berupa tautan mati.
- [x] Layout berfungsi di 1024px ke atas dan collapsible di bawahnya.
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
Halaman admin yang sudah dibuat di phase sebelumnya (`/admin/organizer`, `/admin/fundraiser`, `/admin/zakat/konfigurasi`) harus tersambung ke menu ini.