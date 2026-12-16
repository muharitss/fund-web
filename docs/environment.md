# Konfigurasi Environment Variables — Fund & Zakat

Salin `.env.example` menjadi `.env` (atau `.env.local`) untuk pengembangan lokal. Jangan pernah commit file `.env`, `.env.local`, atau `.vercel` ke repository.

> **Catatan keamanan:** Semua contoh nilai di dokumen ini bersifat **fiktif**. Jangan menaruh kredensial nyata di repository atau dokumentasi.

---

## 1. Daftar Lengkap Variabel Environment

| Variabel | Scope | Dev | Staging | Prod | Contoh Fiktif | Cara Memperoleh & Dampak Jika Kosong |
|---|---|---|---|---|---|---|
| `APP_ENV` | Server | Opsional | Wajib (`staging`) | Wajib (`production`) | `staging` | Menentukan kebijakan validasi lingkungan. Jika kosong saat `NODE_ENV=production`, otomatis dianggap `production`. |
| `DATABASE_URL` | Server | Wajib | Wajib | Wajib | `postgresql://user:pass@ep-demo-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require` | Connection string PostgreSQL (gunakan URL pooler untuk Vercel/serverless). Aplikasi gagal terhubung DB jika kosong. |
| `DATABASE_URL_TEST` | Test lokal | Wajib saat test DB | Tidak dipakai | **Dilarang** | `postgresql://postgres:postgres@localhost:5433/fund_zakat_test?schema=public` | Hanya untuk Vitest integration DB (`docker-compose.test.yml`). Guard test menolak URL non-lokal. |
| `AUTH_SECRET` | Server | Wajib | Wajib (≥32 char) | Wajib (≥32 char) | `example-32-chars-minimum-secret-value` | Jalankan `openssl rand -base64 32`. Signing session JWT Auth.js; startup production gagal jika kosong/<32 karakter. |
| `AUTH_URL` | Server | Opsional | Disarankan | Disarankan | `https://fund-zakat-demo.vercel.app` | Base URL Auth.js. Jika kosong, Auth.js mengandalkan header host bila `AUTH_TRUST_HOST=true`. |
| `AUTH_TRUST_HOST` | Server | Opsional (`false`) | Wajib (`true` di Vercel) | Wajib (`true` di Vercel) | `true` | Diperlukan di belakang reverse proxy / Vercel agar callback & CSRF host Auth.js berfungsi. |
| `APP_URL` | Server | Wajib | Wajib (`https://`) | Wajib (`https://`) | `https://fundzakat.example.org` | Base URL aplikasi server-side dan validasi origin. Wajib `https://` di staging/production. |
| `NEXT_PUBLIC_APP_URL` | Client & Server | Wajib | Wajib (`https://`) | Wajib (`https://`) | `https://fundzakat.example.org` | URL publik untuk tautan share dan referral fundraiser. Wajib `https://` di staging/production. |
| `MIDTRANS_SERVER_KEY` | Server | Opsional (mock) | Wajib (Sandbox) | Wajib (Production) | `SB-Mid-server-CONTOH123` / `Mid-server-CONTOH123` | Diambil dari Dashboard Midtrans → Settings → Access Keys. Jika kosong di production, aplikasi menolak start dan gateway menolak transaksi (mock dilarang). |
| `MIDTRANS_IS_PRODUCTION` | Server & UI | `false` | `false` | Wajib `true` | `false` (staging) / `true` (prod) | Mengarahkan Snap API & `snap.js` ke Sandbox atau Production. Di `APP_ENV=production`, nilai selain `true` ditolak. |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | Client & Server | Opsional (mock) | Wajib (Sandbox) | Wajib (Production) | `SB-Mid-client-CONTOH123` | Client key Midtrans Snap untuk browser. Tanpa ini, checkout Snap gagal memuat. |
| `CLOUDINARY_CLOUD_NAME` | Server & `next.config` | Opsional | Disarankan | Wajib | `contoh-lembaga-cloud` | Nama cloud dari Dashboard Cloudinary. Di dev fallback ke placeholder lokal; di `APP_ENV=production` wajib terisi. |
| `CLOUDINARY_API_KEY` | Server | Opsional | Disarankan | Wajib | `123456789012345` | API Key Cloudinary untuk upload & signed URL dokumen privat. |
| `CLOUDINARY_API_SECRET` | Server | Opsional | Disarankan | Wajib | `contoh-cloudinary-secret-key` | Secret untuk signing upload & download URL privat. **Jangan pernah** diberi prefix `NEXT_PUBLIC_`. |
| `AI_PROVIDER` | Server | Opsional (`none`) | Opsional | Opsional (`gemini`/`openai`/`anthropic`/`none`) | `gemini` | Mengatur adapter LLM (`src/lib/ai`). Default `none` memakai fallback retrieval aman tanpa LLM eksternal. |
| `AI_API_KEY` | Server | Opsional | Opsional | Wajib jika `AI_PROVIDER!=none` | `contoh-ai-api-key` | Diperoleh dari Google AI Studio / OpenAI / Anthropic. Jika kosong, AI Assistant otomatis fallback ke mode non-LLM. |
| `AI_MODEL` | Server | Opsional | Opsional | Opsional | `gemini-2.5-flash` | Override nama model provider AI. Jika kosong, memakai model default per provider. |
| `EMAIL_PROVIDER` | Server | Opsional (`mock`) | Opsional (`mock`/`resend`) | Disarankan (`resend`) | `resend` | Adapter pengiriman email transaksional (`src/lib/email/`). Default `mock` mencatat log aman tanpa mengirim email nyata. |
| `EMAIL_API_KEY` | Server | Opsional | Wajib jika `resend` | Wajib jika `resend` | `re_contoh_api_key` | API Key penyedia email (Resend) untuk mengirim tautan reset password. Jangan pernah ekspos ke client. |
| `EMAIL_FROM` | Server | Opsional | Wajib jika `resend` | Wajib jika `resend` | `Fund & Zakat <no-reply@lembaga.example.org>` | Alamat pengirim email transaksional resmi. |
| `TRUST_PROXY_HEADERS` | Server | `false` | `true` (di Vercel) | `true` (di Vercel) | `true` | Mengizinkan pembacaan `x-forwarded-for` / `x-real-ip` untuk rate limiter. Aktifkan hanya di belakang proxy tepercaya (Vercel). |
| `WITHDRAWAL_ENFORCE_DUAL_CONTROL` | Server | `true` | `true` | `true` | `true` | Menegakkan dual-control admin (pembuat/penyetuju vs pembayar pencairan berbeda). Jangan dimatikan di production. |
| `RATE_LIMIT_LOGIN_MAX` | Server | Opsional (`5`) | Opsional (`5`) | Opsional (`5`) | `5` | Batas percobaan login gagal per pasangan IP + email per window. |
| `RATE_LIMIT_LOGIN_IP_MAX` | Server | Opsional (`25`) | Opsional (`25`) | Opsional (`25`) | `25` | Batas percobaan login gagal per IP per window (mencegah password spraying). |
| `RATE_LIMIT_LOGIN_WINDOW_MS` | Server | Opsional (`900000`) | Opsional | Opsional | `900000` | Window rate limit login dalam milidetik (default 15 menit). |
| `RATE_LIMIT_REGISTER_MAX` | Server | Opsional (`3`) | Opsional | Opsional | `3` | Batas registrasi per IP per window. |
| `RATE_LIMIT_REGISTER_WINDOW_MS` | Server | Opsional (`3600000`) | Opsional | Opsional | `3600000` | Window registrasi dalam milidetik (default 1 jam). |
| `RATE_LIMIT_DONATION_MAX` | Server | Opsional (`10`) | Opsional | Opsional | `10` | Batas pembuatan order donasi per IP per window. |
| `RATE_LIMIT_DONATION_WINDOW_MS` | Server | Opsional (`600000`) | Opsional | Opsional | `600000` | Window donasi dalam milidetik (default 10 menit). |
| `RATE_LIMIT_ZAKAT_MAX` | Server | Opsional (`10`) | Opsional | Opsional | `10` | Batas pembuatan transaksi zakat per IP per window. |
| `RATE_LIMIT_ZAKAT_WINDOW_MS` | Server | Opsional (`600000`) | Opsional | Opsional | `600000` | Window zakat dalam milidetik (default 10 menit). |
| `RATE_LIMIT_AI_GUEST_MAX` | Server | Opsional (`10`) | Opsional | Opsional | `10` | Batas pesan AI guest per window. |
| `RATE_LIMIT_AI_USER_MAX` | Server | Opsional (`30`) | Opsional | Opsional | `30` | Batas pesan AI user login per window. |
| `RATE_LIMIT_AI_WINDOW_MS` | Server | Opsional (`600000`) | Opsional | Opsional | `600000` | Window AI chat dalam milidetik (default 10 menit). |
| `RATE_LIMIT_AI_DAILY_GLOBAL_MAX` | Server | Opsional | Opsional | Disarankan | `5000` | Batas kuota global harian permintaan AI untuk kontrol biaya LLM. |
| `UPSTASH_REDIS_REST_URL` | Server | Opsional | Disarankan | Disarankan | `https://example.upstash.io` | URL REST Upstash Redis untuk rate limiter terdistribusi lintas instance. |
| `UPSTASH_REDIS_REST_TOKEN` | Server | Opsional | Disarankan | Disarankan | `example-upstash-rest-token` | Token REST Upstash Redis untuk autentikasi pipeline rate limiter terdistribusi. |
| `RATE_LIMIT_REQUIRE_REDIS` | Server | Opsional (`false`) | Opsional (`false`) | Disarankan (`true` di multi-instance) | `true` | Jika `true` di production, startup menolak berjalan bila Redis rate limiter belum terkonfigurasi. |
| `CRON_SECRET` | Server | Opsional | Disarankan | Wajib | `contoh-cron-secret-64-hex` | Token Bearer untuk `/api/cron/reconcile-pending`. Di Vercel, otomatis dikirim oleh Vercel Cron jika diset. |
| `HEALTH_READY_TOKEN` | Server | Opsional | Opsional | Disarankan | `contoh-health-token` | Bila diisi, `GET /api/health/ready` mewajibkan header `Authorization: Bearer <token>` atau `x-health-token`. |
| `SENTRY_DSN` | Server | Opsional | Opsional | Disarankan | `https://example@o0.ingest.sentry.io/0` | DSN pelacakan error (interface siap di `src/lib/monitoring/error-tracker.ts`; SDK Sentry belum terpasang default). |
| `BOOTSTRAP_ADMIN_EMAIL` | Script CLI | Opsional | Opsional | Saat bootstrap | `admin@lembaga.example.org` | Dipakai oleh `npm run bootstrap:prod` untuk membuat admin pertama tanpa data demo. |
| `SEED_DEMO_PASSWORD` | Script CLI / E2E | Opsional | Opsional | **Dilarang** | `DemoPasswordContoh2026!` | Password akun demo saat `npm run db:seed` / test E2E. |
| `ALLOW_PROD_SEED` | Script CLI | Tidak dipakai | **Dilarang** | **WAJIB TIDAK ADA** | `false` | Pengaman seed. Validasi runtime menolak start jika `ALLOW_PROD_SEED=true` saat `NODE_ENV=production`. |

---

## 2. Matriks Lingkungan

| Aspek | Development (Lokal) | Staging (mis. Vercel Sandbox) | Production (Live) |
|---|---|---|---|
| `NODE_ENV` | `development` | `production` (Next.js build) | `production` |
| `APP_ENV` | `development` | `staging` | `production` |
| Database | PostgreSQL lokal (`localhost:5432`) | Database staging terpisah (Neon pooler) | Database production terisolasi (Neon pooler) |
| Midtrans | Mock atau Sandbox | **Sandbox** (`MIDTRANS_IS_PRODUCTION=false`, kunci Sandbox wajib) | **Production** (`MIDTRANS_IS_PRODUCTION=true`, kunci Live wajib) |
| Cloudinary | Opsional (fallback placeholder) | Disarankan aktif (folder terpisah/prefix staging) | Wajib aktif (folder publik + privat `authenticated`) |
| AI Assistant | `none` atau key dev | Opsional (`gemini`/`openai`/`anthropic`) | Opsional dengan kuota `RATE_LIMIT_AI_DAILY_GLOBAL_MAX` |
| Seed Demo | Diizinkan (`npm run db:seed`) | Opsional untuk QA staging (tanpa `ALLOW_PROD_SEED` di runtime web) | **DILARANG** (`ALLOW_PROD_SEED` tidak boleh ada) |

---

## 3. Panduan Penyiapan Layanan Eksternal

### A. PostgreSQL & Connection Pooling (Neon / Serverless)
1. Buat database terpisah untuk staging dan production.
2. Pada platform serverless (Vercel), gunakan **pooled connection string** (`-pooler...` dengan `?sslmode=require`) pada `DATABASE_URL` untuk mencegah kehabisan koneksi Postgres.
3. Simpan direct connection string hanya untuk menjalankan `prisma migrate deploy` bila penyedia memerlukan koneksi langsung saat migrasi.

### B. Midtrans (Sandbox & Production)
1. Buka Dashboard Midtrans (Sandbox untuk staging, Production untuk live).
2. Salin **Server Key** (`MIDTRANS_SERVER_KEY`) dan **Client Key** (`NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`). Jangan pernah menggabungkan atau menukar kunci Sandbox dan Production.
3. Atur **Payment Notification URL** ke:
   - Staging: `https://<domain-staging>/api/webhooks/midtrans`
   - Production: `https://<domain-production>/api/webhooks/midtrans`
4. Atur **Finish / Unfinish / Error Redirect URL** ke `/donasi/status` atau domain utama sesuai preferensi.

### C. Cloudinary
1. Buat akun Cloudinary dan catat `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, dan `CLOUDINARY_API_SECRET`.
2. Pastikan aset publik (`programs/`, `updates/`, `articles/`, `avatars/`, `branding/`) dan aset privat (`private/verification/`, `private/withdrawal-proofs/`) dipisahkan; detail lengkap ada di `docs/assets.md`.
3. Jangan memakai upload preset unsigned untuk dokumen privat.

### D. Penyedia AI
1. Pilih `AI_PROVIDER` (`gemini`, `openai`, `anthropic`, atau `none`).
2. Isi `AI_API_KEY` dan opsional `AI_MODEL`. Atur `RATE_LIMIT_AI_DAILY_GLOBAL_MAX` untuk mencegah lonjakan biaya.

### E. Store Rate Limit (Catatan Serverless & Multi-Instance)
Seluruh rate limiter (`src/lib/utils/rate-limit.ts` + `src/lib/utils/rate-limit-redis.ts`) — mencakup auth (login, registrasi, reset password, ubah password), donasi, zakat, fidyah, Snap, rekonsiliasi, AI chat & feedback, pelacakan guest, interaksi doa, laporan program, dan ekspor/anonimisasi akun — otomatis menggunakan Upstash Redis REST API jika `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN` diisi, dan fallback aman ke store in-memory lokal saat belum diset atau tidak terjangkau. Pada serverless multi-instance (Vercel), isi kedua variabel Upstash tersebut (dan aktifkan `RATE_LIMIT_REQUIRE_REDIS="true"`) agar batas rate limit konsisten lintas instance.

---

## 4. Validasi Startup & Checklist "Siap Production"

`src/config/env.ts` divalidasi oleh `src/instrumentation.ts` saat server Node.js production menyala (kecuali fase build). Startup akan **gagal cepat** bila:
- `MIDTRANS_SERVER_KEY` atau `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` kosong (mode mock ditolak).
- `ALLOW_PROD_SEED="true"` diset.
- `AUTH_SECRET` kurang dari 32 karakter.
- `APP_URL` / `NEXT_PUBLIC_APP_URL` tidak memakai `https://` pada `APP_ENV=staging` atau `production`.
- Pada `APP_ENV=production`: `MIDTRANS_IS_PRODUCTION` bukan `true`, Cloudinary belum lengkap, atau `CRON_SECRET` kosong.

### Checklist Siap Production
- [ ] `APP_ENV="production"`
- [ ] `DATABASE_URL` mengarah ke PostgreSQL production (pooled + SSL)
- [ ] `AUTH_SECRET` acak baru ≥ 32 karakter (berbeda dari dev/staging)
- [ ] `AUTH_TRUST_HOST="true"` dan `TRUST_PROXY_HEADERS="true"` (jika di belakang proxy/Vercel)
- [ ] `APP_URL`, `NEXT_PUBLIC_APP_URL`, `AUTH_URL` memakai domain HTTPS final
- [ ] `MIDTRANS_SERVER_KEY`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` kunci live & `MIDTRANS_IS_PRODUCTION="true"`
- [ ] `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` akun production terisi
- [ ] `CRON_SECRET` dan `HEALTH_READY_TOKEN` acak kuat terisi
- [ ] `WITHDRAWAL_ENFORCE_DUAL_CONTROL="true"`
- [ ] **Wajib TIDAK ADA:** `ALLOW_PROD_SEED`, `DATABASE_URL_TEST`, `SEED_DEMO_PASSWORD`
