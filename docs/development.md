# Panduan Pengembangan Lokal — Fund & Zakat

## Prasyarat
- **Node.js LTS** dan **npm** (package manager default).
- **PostgreSQL** (lokal atau via Docker).
- **Akun Sandbox Midtrans** (opsional di Phase 1–2; dibutuhkan mulai Phase 3).
- **Akun Cloudinary** (opsional untuk development; modul upload punya fallback saat belum dikonfigurasi).

## Opsi PostgreSQL via Docker
Untuk menjalankan PostgreSQL lokal secara cepat sebelum `docker-compose.yml` dibuat pada `phase-1/task-02`:

```bash
docker run -d \
  --name fund-zakat-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=fund_zakat \
  -p 5432:5432 \
  postgres:16-alpine
```

Contoh `DATABASE_URL` lokal:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/fund_zakat?schema=public"
```

> File `docker-compose.yml` tersedia di root repository.

### Perintah Database Standar
- `docker compose up -d` — Menjalankan container PostgreSQL lokal (`fund-zakat-pg`).
- `npm run db:migrate` — Membuat dan menerapkan migrasi schema (`prisma migrate dev`).
- `npm run db:deploy` — Menerapkan migrasi di environment non-interaktif (`prisma migrate deploy`).
- `npm run db:seed` — Menjalankan `prisma/seed.ts` (seed modular `prisma/seed/*`). Seed **otomatis menolak berjalan** pada `NODE_ENV=production` kecuali `ALLOW_PROD_SEED=true`.
- `npm run db:verify-finance` — Menjalankan pemeriksaan baca-saja atas 10 invarian konsistensi keuangan (`scripts/verify-finance.ts`).

### Akun Demo Seed (`@demo.fundzakat.test`)
> **Peringatan keamanan**: Password demo diatur lewat environment variable `SEED_DEMO_PASSWORD` (default dev: `DemoFundZakat2026!`). **Jangan pernah** memakai password demo atau menjalankan akun demo ini di environment production.

| Email | Role | Status Profil / Kegunaan |
|---|---|---|
| `admin@demo.fundzakat.test` | `ADMIN` | Pengelola penuh dashboard `/admin`, verifikasi, moderasi, keuangan |
| `donatur1@demo.fundzakat.test` .. `donatur3@demo.fundzakat.test` | `USER` | Donatur & muzakki demo (punya riwayat donasi & zakat) |
| `donatur4@demo.fundzakat.test` | `USER` | Donatur dengan pengajuan fundraiser berstatus `PENDING` |
| `donatur5@demo.fundzakat.test` | `USER` | Donatur dengan pengajuan fundraiser berstatus `REJECTED` |
| `organizer1@demo.fundzakat.test` | `ORGANIZER` | `OrganizerProfile` terverifikasi (`APPROVED`) |
| `organizer2@demo.fundzakat.test` | `ORGANIZER` | `OrganizerProfile` terverifikasi (`APPROVED`) |
| `organizer3@demo.fundzakat.test` | `ORGANIZER` | `OrganizerProfile` berstatus `SUBMITTED` (untuk uji review admin) |
| `fundraiser1@demo.fundzakat.test` .. `fundraiser3@demo.fundzakat.test` | `FUNDRAISER` | Fundraiser disetujui (`DEMOFR01` .. `DEMOFR03`) |
- `npm run db:studio` — Membuka Prisma Studio.
- `npm run db:reset` — Menghapus & mengulang database (`prisma migrate reset`) — **DEV ONLY, dilarang di production**.

### Catatan Rate Limit
Rate limit login & registrasi saat ini memakai store in-memory (`src/lib/utils/rate-limit.ts`) untuk development single-instance. Untuk deployment multi-instance/production, ganti implementasi `RateLimitStore` dengan store persisten seperti Redis.

## Daftar Script npm Standar
> **Catatan**: Script di bawah **akan tersedia setelah Phase 1** (`phase-1/task-01` dan `phase-1/task-02`), sedangkan `test:e2e` pada Phase 9.

| Script | Keterangan | Ketersediaan |
|---|---|---|
| `npm run dev` | Menjalankan server development Next.js | Setelah `phase-1/task-01` |
| `npm run build` | Build produksi Next.js | Setelah `phase-1/task-01` |
| `npm run start` | Menjalankan hasil build produksi | Setelah `phase-1/task-01` |
| `npm run lint` | Menjalankan ESLint | Setelah `phase-1/task-01` |
| `npm run typecheck` | Menjalankan `tsc --noEmit` | Setelah `phase-1/task-01` |
| `npm run test` | Menjalankan unit/integration test (Vitest) | Setelah `phase-1/task-01` |
| `npm run test:e2e` | Menjalankan end-to-end test (Playwright) | Setelah `phase-9/task-12` |
| `npm run db:migrate` | Membuat/menerapkan migrasi Prisma (`prisma migrate dev`) | Setelah `phase-1/task-02` |
| `npm run db:seed` | Menjalankan `prisma/seed.ts` | Setelah `phase-1/task-02` |
| `npm run db:studio` | Membuka Prisma Studio | Setelah `phase-1/task-02` |
| `npm run db:reset` | Reset database (`prisma migrate reset`) — **DEV ONLY, dilarang di production** | Setelah `phase-1/task-02` |

## Alur Kerja Pengerjaan Task
1. Buka `tasks/00-checklist.md` dan pilih task berikutnya yang belum selesai dan seluruh dependensinya sudah selesai.
   - **Perhatian urutan di Phase 4**: kerjakan `phase-4/task-02` (Konfigurasi Nisab) sebelum `phase-4/task-01` (Kalkulator Zakat).
2. Baca `prd.md`, `AGENTS.md`, file task tujuan, dan file task dependensinya.
3. Implementasikan sesuai spesifikasi dan batasan ruang lingkup.
4. Jalankan verifikasi: `npm run lint`, `npm run typecheck`, dan `npm run test` (serta `npm run build` bila relevan).
5. Jika seluruh Acceptance Criteria & Definition of Done (`AGENTS.md` bagian K) terpenuhi, ubah status file task menjadi `Selesai`, centang checklist di file task, dan centang barisnya di `tasks/00-checklist.md`.
6. Tulis laporan sesi sesuai format di `AGENTS.md` bagian J.
