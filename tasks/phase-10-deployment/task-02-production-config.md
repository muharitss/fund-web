# Task: Production Config

## Metadata
- Phase: 10
- Dependensi: phase-10/task-01
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menyiapkan konfigurasi build dan hosting production yang aman, termasuk keputusan platform dan penanganan keterbatasannya.

## Ruang Lingkup
- Keputusan platform hosting dan dokumentasinya.
- Konfigurasi build, runtime, header, cache.
- Pipeline CI.

## Di Luar Ruang Lingkup
- Migrasi data production (task-03), monitoring (task-06).

## Detail Spesifikasi
- **Platform**: pilih dan catat alasan (mis. Vercel untuk Next.js, atau VPS/container). Perhatikan implikasi: serverless membutuhkan connection pooling untuk PostgreSQL (mis. pooler atau Prisma Accelerate/driver adapter), store rate limit eksternal (bukan in-memory), dan batas durasi fungsi untuk webhook.
- Region dekat pengguna dan database (mis. Asia Tenggara).
- Build: `npm run build` bersih tanpa warning kritis; `output` sesuai platform; `prisma generate` saat build.
- Header keamanan dari phase-9/task-13 aktif; HTTPS wajib; redirect www/non-www konsisten.
- Cache: halaman publik memakai revalidate/tag yang sudah dibuat; halaman dengan data pengguna dan admin tidak di-cache bersama.
- **Webhook Midtrans**: URL stabil `https://<domain>/api/webhooks/midtrans`; tidak boleh berada di balik autentikasi atau middleware yang memblokir; pastikan body mentah tersedia untuk verifikasi.
- **PWA (enhancement)**: manifest dan ikon; service worker hanya jika sederhana dan tidak men-cache data transaksi/pribadi; bukan blocker rilis.
- CI (mis. GitHub Actions): pada pull request jalankan install, lint, typecheck, unit test, build; integrasi/e2e sesuai kemampuan runner. Secret CI lewat secret manager, bukan di repository.
- Branch protection dan proses rilis (staging → production) didokumentasikan di `docs/deployment.md`.

## File yang Akan Dibuat/Diubah
- `next.config.ts`, `.github/workflows/ci.yml`
- `docs/deployment.md`
- `public/manifest.webmanifest`, `public/icons/*` (jika PWA)

## Acceptance Criteria
- [ ] Build production lulus di CI.
- [ ] Keputusan platform dan implikasinya terdokumentasi.
- [ ] Webhook dapat dijangkau dan menerima body mentah.
- [ ] Tidak ada secret di workflow atau repository.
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
Pemilihan platform dan domain memerlukan keputusan pemilik produk; jangan menebak.