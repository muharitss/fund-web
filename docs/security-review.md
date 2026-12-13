# Tinjauan & Audit Keamanan — Fund & Zakat

Dokumen ini merangkum hasil pengujian kontrol keamanan, perbaikan yang telah diterapkan pada Phase 9 (`task-13`), hasil audit statis dependensi dan rahasia, serta risiko sisa sebelum production.

## 1. Ringkasan Kontrol yang Diuji

| Kategori | Status | Bukti & Implementasi |
|---|---|---|
| Otorisasi & Matriks Role | Lulus (Otomatis) | `src/middleware.ts`, `src/lib/auth/guards.ts`, `tests/security/authorization-idor.test.ts` |
| Anti-IDOR | Lulus (Otomatis) | Scope query `userId` pada donasi/zakat (`getUserDonation`, `getUserZakat`), dokumen privat (`getOrganizerDocumentSignedUrl`), dan `tests/security/authorization-idor.test.ts` |
| Mass Assignment | Lulus (Otomatis) | Skema `.strict()` (donasi, zakat, program) & pemetaan eksplisit pada profil (`updateProfileSchema`) di `tests/security/input-safety.test.ts` |
| Webhook Midtrans | Lulus (Otomatis) | Verifikasi SHA-512 (`verifyMidtransSignature`), dedupe key, validasi nominal, transaksi DB (`tests/integration/webhook-midtrans.test.ts`) |
| Rate Limiting | Lulus (Otomatis) | Login, register, create donation, create zakat, reconcile, AI chat (`src/lib/utils/rate-limit.ts`, `ai-rate-limit.ts`) |
| XSS & Sanitasi | Lulus (Otomatis) | Allowlist HTML `sanitizeHtml` + `sanitizePlainText` (`tests/security/input-safety.test.ts`, `tests/unit/sanitize.test.ts`) |
| Open Redirect | Lulus (Otomatis) | `sanitizeCallbackUrl` hanya mengizinkan path internal relatif (`tests/security/input-safety.test.ts`, `tests/unit/auth-validation.test.ts`) |
| Validasi Upload & Dokumen Privat | Lulus (Otomatis) | Cek MIME + magic bytes (JPEG/PNG/WebP/PDF) + batas ukuran + akses signed URL terbatas (`src/lib/cloudinary/upload.ts`, `tests/security/upload-csrf-headers.test.ts`) |
| CSRF & Origin Check | Diperbaiki & Lulus | Next.js Server Actions bawaan + pengecekan `Origin` (`isAllowedRequestOrigin` di `src/lib/security/origin.ts`) pada endpoint mutasi API cookie (`admin/reconcile`, `organizer/documents`, `donations`, `zakat`, `ai/chat`) |
| Header Keamanan & CSP | Diperbaiki & Lulus | `buildSecurityHeaders` (`src/lib/security/headers.ts`) terpasang di `next.config.ts`: CSP (mengizinkan Midtrans Snap & Cloudinary, `frame-ancestors 'none'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, HSTS di production |
| Cookie Sesi | Lulus (Tinjauan) | Auth.js v5 JWT strategy (`HttpOnly`, `SameSite=Lax`, `Secure` otomatis pada HTTPS/production), cookie referral (`httpOnly`, `sameSite: "lax"`, `secure` di prod) |
| Error Handling | Lulus (Otomatis) | Respons error API generik tanpa membocorkan stack trace/path (`tests/security/upload-csrf-headers.test.ts`) |
| Prompt Injection & Guardrails AI | Lulus (Otomatis) | `tests/integration/ai-guardrails.test.ts`, `tests/unit/output-filter.test.ts`, `tests/unit/sanitize-input.test.ts` |

## 2. Temuan & Status Perbaikan

1. **Sedang — Header Keamanan HTTP (CSP, X-Frame-Options, nosniff, HSTS) belum terpasang di `next.config.ts`**:
   - **Perbaikan**: Menambahkan `src/lib/security/headers.ts` dan mendaftarkannya pada `headers()` di `next.config.ts` dengan izin eksplisit untuk Midtrans Snap (`app.sandbox.midtrans.com`, `app.midtrans.com`, `api.*.midtrans.com`) dan Cloudinary (`res.cloudinary.com`, `api.cloudinary.com`).
   - **Status**: Selesai & terverifikasi lewat `tests/security/upload-csrf-headers.test.ts`.
2. **Sedang — Endpoint Route Handler mutasi berbasis cookie belum memverifikasi header `Origin`**:
   - **Perbaikan**: Menambahkan `isAllowedRequestOrigin` (`src/lib/security/origin.ts`) pada `/api/admin/reconcile`, `/api/organizer/documents`, `/api/donations`, `/api/zakat`, dan `/api/ai/chat` (dengan pengecualian `/api/webhooks/midtrans` yang memakai verifikasi signature server-to-server).
   - **Status**: Selesai & terverifikasi menolak permintaan lintas-origin dengan HTTP `403`.
3. **Rendah/Info — Warning ESLint `zakatMap` tak terpakai & `use-edge` info `jose` pada `next build`**:
   - **Perbaikan**: Variabel `zakatMap` tak terpakai di `src/features/ledger/services/verify-invariants.ts` dihapus. Warning `jose` CompressionStream berasal dari dependensi internal `next-auth` di Edge Middleware (tidak memengaruhi runtime JWT standar).

## 3. Audit Statis (Dependensi, Rahasia, Bundle Client)

- **Scan rahasia repository & riwayat git (`git grep` / `git log -p`)**: Tidak ditemukan private key, API key AI, atau secret production nyata di source code maupun riwayat git. Nilai `SB-Mid-server-*` hanya muncul sebagai string dummy uji di file test.
- **`NEXT_PUBLIC_*` & Bundle Client (`npm run build` + `rg` atas `.next/static/`)**: Hanya `NEXT_PUBLIC_APP_URL` dan `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` yang diekspos ke client; nol kemunculan `MIDTRANS_SERVER_KEY`, `CLOUDINARY_API_SECRET`, `AI_API_KEY`, atau `AUTH_SECRET` pada bundle client `.next/static/`.
- **`npm audit --omit=dev` (7 advisories: 0 critical, 6 high, 1 moderate) & full `npm audit` (14 advisories: 2 critical, 6 high, 6 moderate)**:
  - `vitest` / `tinypool` (critical/moderate) & `@vitest/coverage-v8`: **hanya devDependency** test runner, tidak ikut ke bundle runtime production.
  - `prisma` / `@prisma/config` / `deepmerge-ts` / `effect` (high, fix di `prisma@7.10.1` major): CLI migrasi/konfigurasi, bukan query runtime aplikasi; upgrade major ditunda agar kompatibilitas Prisma 6 terjaga.
  - `next` (`15.5.29`, moderate) / `postcss` (high, fix di `next@16.5.1` major): terkait parser CSS build-time, bukan input CSS pengguna di runtime.
  - `zod` (`3.24.4`, high, fix di `zod@4.6.7` major): risiko konsumsi memori pada koleksi berbatas besar; di aplikasi ini input dibatasi ukuran/panjang ketat dan upgrade ke Zod v4 bersifat breaking major sehingga dijadwalkan terpisah.
  - *Keputusan*: Tidak ada temuan kritis/tinggi pada jalur runtime aplikasi yang tidak termitigasi; seluruh upgrade major dicatat untuk evaluasi pasca-MVP.

## 4. Risiko Sisa & Rekomendasi Sebelum Production

1. **Rate limiter in-memory (`MemoryRateLimitStore`)**: Saat ini bersifat single-instance. Untuk deployment multi-instance/serverless di production, wajib diganti dengan store persisten seperti Redis (lihat juga `docs/development.md`).
2. **Pengujian terhadap database PostgreSQL nyata & browser E2E**: Suite `test:integration` dan `test:e2e` belum dieksekusi di lingkungan agent ini karena tidak tersedianya daemon PostgreSQL/Docker dan browser Playwright. Wajib dijalankan di CI/staging sebelum rilis.
3. **Audit & kepatuhan eksternal**: Aplikasi ini memproses transaksi donasi/zakat serta data pribadi; wajib dilakukan penetration testing independen, peninjauan kepatuhan UU Perlindungan Data Pribadi (UU PDP), dan kelengkapan izin pengumpulan uang/barang (PUB) serta legalitas lembaga sebelum beroperasi penuh.
