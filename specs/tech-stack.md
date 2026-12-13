# Tech Stack & Architecture — Fund & Zakat

> Dokumentasi teknis ini disusun berdasarkan dependensi di `package.json`, `prisma/schema.prisma`, konfigurasi runtime, dan struktur aktual di `src/`.

## 1. Core Stack & Versi

| Layer | Teknologi | Versi (`package.json`) | Keterangan |
|---|---|---|---|
| Framework | Next.js (App Router) | `^15.5.29` | Full-stack monorepo (SSR, Server Actions, Route Handlers) |
| UI Runtime | React & React DOM | `^19.1.0` | Server & Client Components |
| Bahasa | TypeScript | `^5.8.0` | `strict: true`, `noUncheckedIndexedAccess: true`, target `ES2022` |
| Styling | Tailwind CSS + PostCSS | `^4.1.0` | Utility-first CSS (`@tailwindcss/postcss`), `clsx` (`^2.1.1`), `tailwind-merge` (`^3.3.1`) |
| Icon | Lucide React | `^0.542.0` | Ikon UI konsisten (tanpa emoji) |
| Validasi | Zod | `^3.24.4` | Skema validasi bersama client & server (17 file di `src/lib/validations/`) |

## 2. Database & Skema Data

- **Database**: PostgreSQL (`postgres:16-alpine` di `docker-compose.yml` port `5432` dan `docker-compose.test.yml` port `5433` dengan `tmpfs`).
- **ORM**: Prisma `^6.19.3` (`prisma` & `@prisma/client`), singleton di `src/lib/db/prisma.ts`.
- **Skala Skema (`prisma/schema.prisma`)**: **32 model**, **20 enum**, dan **7 migrasi SQL** (`20261212000000_init` s.d. `20261212060000_phase7_admin`).
- **Konvensi Skema**:
  - Seluruh primary key memakai `cuid()`.
  - Seluruh nominal uang memakai `@db.Decimal(15, 2)`.
  - Waktu disimpan dalam UTC dan ditampilkan pada zona `Asia/Jakarta`.

### Ringkasan Model per Domain
- **Auth & Pengguna**: `User`, `UserProfile`, `Account`, `Session`, `VerificationToken`, `Notification`.
- **Program & Konten**: `ProgramCategory`, `Program`, `ProgramUpdate`, `ArticleCategory`, `Article`, `DonationPrayer`.
- **Donasi & Pembayaran**: `Donation`, `PaymentTransaction`, `PaymentWebhookEvent`.
- **Zakat**: `ZakatCalculationConfig`, `ZakatTransaction`.
- **Organizer & Fundraiser**: `OrganizerProfile`, `VerificationDocument`, `FundraiserApplication`, `FundraiserProfile`, `FundraiserReferral`, `FundraiserAttribution`.
- **Keuangan & Audit**: `Withdrawal`, `Distribution`, `DistributionReport`, `DistributionReportItem`, `FinancialLedger`, `AuditLog`.
- **AI & Pengaturan**: `AIKnowledgeBase`, `AIFAQ`, `SiteSetting`.

## 3. Autentikasi, Otorisasi & Keamanan

- **Auth**: `next-auth` (`5.0.0-beta.32`) + `@auth/prisma-adapter` (`^2.10.0`) dengan Credentials provider dan strategi sesi JWT (`src/lib/auth/index.ts`, `src/lib/auth/config.ts`).
- **Password Hashing**: `bcryptjs` (`^3.0.2`).
- **Isolasi Server**: Package `server-only` (`^0.0.1`) dipakai pada modul rahasia (`src/lib/ai`, `src/lib/cloudinary/client.ts`, dll.).
- **Middleware & Guards**:
  - `src/middleware.ts` memproteksi `/akun/*`, `/organizer/*`, `/admin/*`, `/api/admin/*`, serta mengembalikan `404` untuk `/dev/*` di `production`.
  - Guard role & ownership berada di `src/lib/auth/guards.ts` dan service masing-masing fitur.
- **Keamanan HTTP & Input**:
  - `src/lib/security/headers.ts` terpasang di `next.config.ts` (CSP untuk Midtrans Snap & Cloudinary, `frame-ancestors 'none'`, `object-src 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, serta HSTS di production).
  - `src/lib/security/origin.ts` untuk validasi `Origin` pada endpoint mutasi berbasis cookie.
  - `src/lib/utils/sanitize.ts` untuk sanitasi rich-text HTML dan plain text.
  - `src/lib/utils/rate-limit.ts` (`MemoryRateLimitStore`) membatasi login, registrasi, pembuatan donasi/zakat, rekonsiliasi, ganti password, dan AI chat.

## 4. Integrasi Eksternal & Abstraksi

| Layanan | Lokasi Abstraksi | Implementasi & Fallback |
|---|---|---|
| **Pembayaran (Midtrans)** | `src/lib/midtrans/` (`PaymentGateway`) | `MidtransGateway` (Snap + verifikasi SHA-512 webhook + status check). Jika `MIDTRANS_SERVER_KEY` kosong di non-production, otomatis memakai `MockPaymentGateway`; di `production` melempar `MidtransConfigError`. |
| **Media & Dokumen (Cloudinary)** | `src/lib/cloudinary/` | Upload bertanda tangan (validasi MIME + magic bytes untuk JPEG/PNG/WebP/PDF) & signed URL dokumen privat organizer. Memiliki fallback lokal saat kredensial dev kosong; `res.cloudinary.com` terdaftar di `next.config.ts`. |
| **AI Assistant** | `src/lib/ai/` (`AIProvider`) | `GeminiAIProvider` (REST Gemini `v1beta`, default model `gemini-2.5-flash`, timeout `20.000 ms`, maks `1` retry untuk 5xx/jaringan). Default `NullAIProvider` saat `AI_PROVIDER="none"` atau `AI_API_KEY` kosong. |

## 5. Arsitektur Aplikasi (`src/` & Pendukung)

- **Routing (`src/app/`)**: **56 halaman (`page.tsx`)** dan **16 route handler API (`route.ts`)**:
  - Route groups UI: `(public)`, `(auth)`, `(user)`, `(organizer)`, `admin`, serta `dev/ui` (khusus non-production).
  - Endpoint API utama: `/api/auth/[...nextauth]`, `/api/donations`, `/api/zakat`, `/api/payments/{snap,reconcile,dev-simulate}`, `/api/webhooks/midtrans`, `/api/referrals/track`, `/api/ai/chat`, `/api/organizer/documents/**`, `/api/admin/{reconcile,transactions/export,articles/upload-cover,settings/upload-logo,withdrawals/[id]/proof}`.
- **Domain Modules (`src/features/`)**: 19 modul terstruktur (`account`, `admin`, `ai-assistant`, `articles`, `audit`, `auth`, `distributions`, `donations`, `fundraisers`, `ledger`, `notifications`, `organizers`, `payments`, `prayers`, `programs`, `settings`, `users`, `withdrawals`, `zakat`).
- **UI & Config**: 12 folder komponen di `src/components/`, konfigurasi di `src/config/`, hooks di `src/hooks/`, dan tipe global di `src/types/`.
- **Seed & Verifikasi Finansial**: `prisma/seed.ts` + 16 modul di `prisma/seed/`, serta `scripts/verify-finance.ts` (`npm run db:verify-finance`).

## 6. Pengujian & Quality Tooling

- **Unit & In-Memory Integration**: Vitest (`^3.2.0`) + `@vitest/coverage-v8` (`^3.2.7`) dengan threshold coverage 70% (lines/functions/statements) untuk modul inti di `vitest.config.ts`.
  - **40** file unit test (`tests/unit/*.test.ts`)
  - **53** file integration test service/handler (`tests/integration/*.test.ts`)
  - **3** file security test (`tests/security/*.test.ts`)
- **Real Database Integration**: `vitest.integration.config.ts` (`tests/integration/db/backend-flows.test.ts`), mewajibkan `DATABASE_URL_TEST` mengarah ke database test.
- **End-to-End Browser**: Playwright (`^1.66.0`) + `@axe-core/playwright` (`^4.14.1`) di `playwright.config.ts` dengan **6** file spec (`tests/e2e/*.spec.ts`) untuk profil `mobile-375`, `mobile-430`, dan `desktop-admin` (`1280x800`).
- **Linting & Formatting**: ESLint (`^9.25.0`, `eslint-config-next`), Prettier (`^3.5.0`), dan `tsx` (`^4.19.0`).

## 7. Batasan & Utang Teknis Teridentifikasi

1. **Rate Limiter In-Memory (`MemoryRateLimitStore`)**: Saat ini berjalan di memori proses tunggal (ditandai `shortcut:` di `src/lib/utils/rate-limit.ts`); perlu diganti ke Redis sebelum deployment multi-instance/serverless.
2. **Penundaan Upgrade Major Dependency**: Sesuai `docs/security-review.md`, upgrade `prisma` (6 → 7), `next` (15 → 16), dan `zod` (3 → 4) ditunda ke pasca-MVP untuk menjaga stabilitas kompatibilitas.
