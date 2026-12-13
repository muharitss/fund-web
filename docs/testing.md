# Panduan Pengujian — Fund & Zakat

Dokumen ini menjelaskan jenis pengujian, cara menjalankan, aturan database terisolasi, dan ambang cakupan.

## 1. Jenis Pengujian

| Jenis | Perintah | Cakupan |
|---|---|---|
| Unit & Service Integration (in-memory/mock) | `npm run test` | Kalkulator zakat, validasi Zod, sanitasi HTML, transisi status, signature Midtrans, rate limit, guard role, seed kontrak, verifier invarian, kontrol keamanan |
| Laporan Cakupan (Vitest V8) | `npm run test:coverage` | Modul inti `src/lib/**` dan `src/features/**/services/**` yang terkonfigurasi di `vitest.config.ts` |
| Integration Test Database Nyata | `npm run test:integration` | Alur backend lintas modul terhadap PostgreSQL terisolasi (`tests/integration/db/**`) |
| End-to-End Browser (Playwright) | `npm run test:e2e` | Alur UI mobile (375px, 430px) & desktop admin (1280px), responsif overflow, aksesibilitas (`@axe-core/playwright`) |

## 2. Database Khusus Test (`DATABASE_URL_TEST`)

Suite `npm run test:integration` **menolak berjalan** apabila `DATABASE_URL_TEST` kosong, tidak valid, atau tidak mengarah ke nama database yang mengandung `test` (mencegah penghapusan data development/production).

Untuk menjalankan PostgreSQL khusus test via Docker:
```bash
docker compose -f docker-compose.test.yml up -d
export DATABASE_URL_TEST="postgresql://postgres:postgres@localhost:5433/fund_zakat_test?schema=public"
DATABASE_URL="$DATABASE_URL_TEST" npx prisma migrate deploy
npm run test:integration
```

## 3. Pengujian E2E (Playwright)

Suite E2E menggunakan mode gateway & AI tiruan (tanpa Midtrans/AI/Cloudinary eksternal):
```bash
npx playwright install chromium
DATABASE_URL="$DATABASE_URL_TEST" npm run db:seed
npm run test:e2e
```
Artefak trace dan screenshot otomatis disimpan di `test-results/` hanya saat gagal.

## 4. Ambang Cakupan (`vitest.config.ts`)

Ambang cakupan pada modul logika bisnis inti (`src/lib/utils`, `src/lib/validations`, `src/lib/auth`, `src/lib/security`, `src/features/zakat/calculators`, `src/features/programs/utils`, `src/features/payments/services`, `src/features/ledger/services`, `src/features/ai-assistant/services`) dikonfigurasi di `vitest.config.ts` dan diverifikasi melalui `npm run test:coverage`.
