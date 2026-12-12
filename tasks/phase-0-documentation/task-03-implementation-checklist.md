# Task: Implementation Checklist

## Metadata
- Phase: 0
- Dependensi: phase-0/task-02
- Estimasi: S
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menyiapkan panduan pengembangan awal agar setiap sesi agent berikutnya bisa langsung bekerja.

## Ruang Lingkup
- Pastikan `tasks/00-checklist.md` sinkron dengan semua file task.
- Buat `docs/development.md` berisi kebutuhan lokal dan perintah standar.

## Di Luar Ruang Lingkup
- Setup proyek Next.js (dikerjakan di phase-1/task-01).

## Detail Spesifikasi
`docs/development.md` memuat:
- Prasyarat: Node.js LTS, npm, PostgreSQL (lokal atau Docker), akun sandbox Midtrans, akun Cloudinary (opsional untuk dev).
- Daftar script npm standar yang akan tersedia: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`, `db:migrate`, `db:seed`, `db:studio`, `db:reset` (dev only).
- Alur kerja: ambil task → kerjakan → update checklist.
- Opsi PostgreSQL via Docker (contoh `docker run` atau `docker-compose.yml` sederhana).

## File yang Akan Dibuat/Diubah
- `docs/development.md`
- `tasks/00-checklist.md`

## Acceptance Criteria
- [x] `docs/development.md` ada dan lengkap.
- [x] `00-checklist.md` berisi tepat semua task yang ada di folder `tasks/`.

## Checklist Pengerjaan
- [x] Baca prd.md, agents.md, dan task dependensi
- [x] Periksa implementasi yang ada
- [x] Buat rencana
- [x] Implementasi
- [x] Lint (N/A — task dokumentasi)
- [x] Typecheck (N/A — task dokumentasi)
- [x] Test terkait (N/A — task dokumentasi)
- [x] Perbaiki error
- [x] Laporkan hasil

## Catatan
Script yang disebut di dokumen akan benar-benar dibuat pada Phase 1; tandai "akan tersedia setelah phase-1".