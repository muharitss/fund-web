# Roadmap & Project Status — Fund & Zakat

> Status di bawah mencerminkan kondisi aktual repository pada commit `240903c` dan perbandingan terhadap `tasks/00-checklist.md`.

## 1. Ringkasan Kondisi Saat Ini

- **Implementasi Fitur (Phase 0–8)**: Seluruh fitur inti aplikasi (Foundation, Public Website, Donation + Midtrans, Zakat, User Account, Organizer & Fundraiser, Admin Dashboard, dan AI Assistant) telah diimplementasikan pada `src/` dan `prisma/migrations/` (7 migrasi).
- **Seed, Verifikasi & QA (Phase 9)**: Seluruh kode pendukung Phase 9 telah tersedia (16 file seed modular di `prisma/seed/`, `scripts/verify-finance.ts`, 40 unit test, 54 integration test, 3 security test, 6 E2E Playwright spec, serta perbaikan header keamanan & CSRF). Namun, sebagian checklist Phase 9 masih belum dicentang karena suite berbasis **PostgreSQL nyata** (`db:seed`, `db:verify-finance`, `test:integration`) dan **browser Playwright** (`test:e2e`) belum dieksekusi di lingkungan yang memiliki daemon PostgreSQL/Docker dan browser Playwright (tercatat di `docs/security-review.md`).
- **Deployment (Phase 10)**: Belum dikerjakan (0/7 task).

## 2. Status per Phase (Phase 0–10)

| Phase | Checklist (`tasks/00-checklist.md`) | Kondisi Kode Aktual | Catatan Kesenjangan |
|---|---|---|---|
| **Phase 0 — Documentation** | 3 / 3 selesai | Lengkap | `prd.md`, `AGENTS.md`, `tasks/` tersedia |
| **Phase 1 — Foundation** | 5 / 6 selesai | Implementasi lengkap | `phase-1/task-02` masih terbuka (menunggu verifikasi runtime migrasi terhadap PostgreSQL lokal) |
| **Phase 2 — Public Website** | 8 / 8 selesai | Lengkap | Halaman publik, shell mobile, 4 bottom nav, sidebar drawer kanan |
| **Phase 3 — Donation** | 7 / 7 selesai | Lengkap | Form donasi, guest/user, Midtrans Snap/Mock, webhook SHA-512, status & riwayat |
| **Phase 4 — Zakat** | 5 / 5 selesai | Lengkap | Kalkulator zakat, konfigurasi nisab admin, transaksi, pembayaran, riwayat |
| **Phase 5 — User Account** | 5 / 5 selesai | Lengkap | Dashboard `/akun`, ringkasan donasi, riwayat, rekomendasi, profil |
| **Phase 6 — Organizer & Fundraiser** | 7 / 7 selesai | Lengkap | Profil, verifikasi dokumen privat, program & update, fundraiser referral |
| **Phase 7 — Admin** | 11 / 11 selesai | Lengkap | Dashboard admin desktop, manajemen program/user/keuangan/konten/AI/settings/audit |
| **Phase 8 — AI Assistant** | 6 / 6 selesai | Lengkap | `AIProvider` (Gemini/Null), retrieval KB, guardrails, chat UI, rate limit |
| **Phase 9 — Seed & QA** | 3 / 13 selesai | Kode seed & seluruh test suite sudah ada | `task-10` (unit), `task-11` (integration), `task-13` (security) tercentang; `task-01..09` (seed + verify-finance di DB nyata) & `task-12` (E2E browser) menunggu eksekusi runtime |
| **Phase 10 — Deployment** | 0 / 7 selesai | Belum dimulai | Tugas produksi di `tasks/phase-10-deployment/` belum dieksekusi |

## 3. Rencana Kerja Selanjutnya Menuju Production

### Tahap A — Penutupan Verifikasi Runtime (Phase 1 & Phase 9)
1. Nyalakan PostgreSQL lokal/test (`docker-compose.yml` port `5432` dan `docker-compose.test.yml` port `5433`).
2. Jalankan migrasi Prisma (`npx prisma migrate deploy`), eksekusi seed (`npm run db:seed`), dan verifikasi invarian keuangan (`npm run db:verify-finance`) untuk menutup `phase-1/task-02` dan `phase-9/task-01` s.d. `phase-9/task-09`.
3. Jalankan `npm run test:integration` terhadap `DATABASE_URL_TEST`.
4. Jalankan `npm run test:e2e` (Playwright `mobile-375`, `mobile-430`, `desktop-admin`) untuk menutup `phase-9/task-12`.

### Tahap B — Deployment & Production Readiness (Phase 10)
Mengacu pada `tasks/phase-10-deployment/`:
1. **`task-01` Environment Docs**: Finalisasi daftar env production & rotasi secret (`AUTH_SECRET`, `MIDTRANS_*`, `CLOUDINARY_*`, `AI_*`).
2. **`task-02` Production Config**: Konfigurasi build/runtime production, termasuk migrasi `MemoryRateLimitStore` ke store persisten (mis. Redis) jika berjalan multi-instance/serverless.
3. **`task-03` Database Migration**: Prosedur migrasi production (`prisma migrate deploy`) dan bootstrap akun admin production non-demo.
4. **`task-04` Asset Config**: Konfigurasi folder/preset Cloudinary production dan proteksi dokumen verifikasi privat.
5. **`task-05` Payment Production**: Aktivasi Midtrans Production (`MIDTRANS_IS_PRODUCTION="true"`), URL webhook live, dan uji transaksi nominal kecil.
6. **`task-06` Logging & Monitoring**: Logging terstruktur tanpa kebocoran secret/PII, alert error webhook/pembayaran, dan health monitoring.
7. **`task-07` Backup Strategy**: Jadwal backup otomatis PostgreSQL dan simulasi prosedur restore.

### Tahap C — Prasyarat Operasional & Kepatuhan (Non-Kode)
- Penetration testing independen sebelum go-live.
- Peninjauan kepatuhan UU Perlindungan Data Pribadi (UU PDP).
- Kelengkapan izin Pengumpulan Uang dan Barang (PUB) serta legalitas resmi lembaga pengelola.

## 4. Backlog Pasca-MVP (Setelah Rilis Awal)

- Evaluasi upgrade major dependency yang ditunda (`next` 15 → 16, `prisma` 6 → 7, `zod` 3 → 4).
- Peningkatan pasca-MVP (hanya dengan persetujuan pemilik produk): dukungan PWA, kanal notifikasi tambahan, atau ekspansi provider AI/pembayaran baru di atas abstraksi yang sudah ada.
