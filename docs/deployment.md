# Panduan Deployment & Konfigurasi Production — Fund & Zakat

Dokumen ini mencatat keputusan arsitektur hosting, implikasi serverless, konfigurasi keamanan, pipeline CI, dan alur rilis staging → production.

---

## 1. Keputusan Platform Hosting

- **Platform aplikasi:** **Vercel** (Next.js App Router).
  - *Alasan:* Dukungan native untuk Next.js 15 App Router, middleware edge/node, route handler API, header keamanan per-route, dan deployment otomatis lewat Vercel CLI / Git.
- **Database:** **PostgreSQL (Neon)** dengan connection pooling (`-pooler`) dan SSL (`sslmode=require`).
- **Region aplikasi:** `sin1` (Singapore / Asia Tenggara) melalui `vercel.json` agar dekat dengan pengguna Indonesia serta wilayah Asia Tenggara.

### Implikasi Arsitektur Serverless & Mitigasi
1. **Connection Pooling PostgreSQL:** Fungsi serverless membuat koneksi singkat per cold start; `DATABASE_URL` wajib memakai URL pooler Neon agar batas koneksi Postgres tidak habis.
2. **Rate Limit Store:** Implementasi saat ini (`src/lib/utils/rate-limit.ts`) memakai `Map` in-memory per instance. Pada Vercel serverless, ini efektif per warm instance, namun tidak terbagi lintas region/instance baru. **Rekomendasi skala lanjut:** ganti `RateLimitStore` dengan store terpusat berbasis Redis (mis. Upstash Redis).
3. **Batas Durasi Fungsi (Webhook & Cron):** `vercel.json` menetapkan `maxDuration: 30` untuk `/api/webhooks/midtrans` dan `60` untuk `/api/cron/reconcile-pending`.
4. **Cron Schedule:** `vercel.json` memakai jadwal harian `0 2 * * *` agar kompatibel dengan paket Vercel Hobby maupun Pro. Untuk rekonsiliasi tiap 15 menit (`*/15 * * * *`), aktifkan paket Vercel Pro atau panggil `POST /api/cron/reconcile-pending` dengan header `Authorization: Bearer <CRON_SECRET>` dari scheduler eksternal.

---

## 2. Build, Keamanan, & Caching

- **Build command:** `npm run build` (`prisma generate && next build`), memastikan Prisma Client selalu dihasilkan sesuai `prisma/schema.prisma`.
- **Header keamanan (`next.config.ts` & `src/lib/security/headers.ts`):**
  - `Content-Security-Policy` (mengizinkan Midtrans Snap & Cloudinary `res.cloudinary.com`, dengan `upgrade-insecure-requests` di production).
  - `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.
  - `poweredByHeader: false`.
- **HTTPS & Redirect Domain:** Vercel menegakkan HTTPS otomatis; domain kustom (www vs non-www) diarahkan konsisten lewat pengaturan Domains Vercel.
- **Caching:**
  - Halaman publik memakai ISR/revalidation sesuai konfigurasi per halaman.
  - Halaman akun pengguna (`/akun/*`), organizer (`/organizer/*`), admin (`/admin/*`), status transaksi, dan endpoint privat memakai rendering dinamis / `Cache-Control: no-store` sehingga tidak pernah ter-cache lintas pengguna.

---

## 3. Jangkauan Webhook Midtrans

- URL webhook publik: `https://<domain>/api/webhooks/midtrans`.
- **Tidak terblokir middleware auth:** `src/middleware.ts` hanya memproteksi `/dev`, `/akun/:path+`, `/organizer`, `/admin`, dan `/api/admin/*`.
- **Body mentah:** Handler membaca `await request.text()` terlebih dahulu lalu `JSON.parse()` dan memverifikasi `SHA512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)`.
- Pastikan **Deployment Protection / Vercel Authentication** tidak diaktifkan pada URL webhook production/staging publik agar request dari server Midtrans tidak mendapat 401/403 dari platform.

---

## 4. PWA Enhancement (Ringan & Aman)

- Disediakan `public/manifest.webmanifest` beserta ikon SVG (`/icons/icon-192.svg`, `/icons/icon-512.svg`) yang ditautkan di `src/app/layout.tsx`.
- Sengaja **tidak** memasang Service Worker agresif agar halaman transaksi, status donasi/zakat, dan data akun tidak pernah tersimpan di cache browser offline.

---

## 5. CI Pipeline & Proses Rilis

- **GitHub Actions (`.github/workflows/ci.yml`):** berjalan otomatis pada `pull_request` dan `push` ke `main`.
  - Langkah: `npm ci` → `npx prisma generate` → `npm run lint` → `npm run typecheck` → `npm run test` → `npm run build`.
  - Menggunakan variabel dummy non-rahasia untuk build CI; tidak ada secret nyata di repository atau file workflow.
- **Branch Protection (`main`) yang disarankan:**
  - Wajib melalui Pull Request dengan minimal 1 reviewer.
  - Wajib lulus status check `Verify` dari workflow CI.
  - Larang force-push dan hapus langsung branch `main`.
- **Alur Rilis Staging → Production:**
  1. Merge PR ke branch staging / jalankan deploy preview atau staging (`APP_ENV=staging`, Midtrans Sandbox).
  2. Verifikasi health check (`/api/health`, `/api/health/ready`), alur donasi/zakat sandbox, dan E2E smoke test.
  3. Untuk rilis production: jalankan backup database (lihat `docs/backup-restore.md`) → `npm run db:deploy` → `npm run db:verify-finance` → deploy dengan `vercel deploy --prod` menggunakan environment `APP_ENV=production`.
