# Task: Setup Prisma & PostgreSQL

## Metadata
- Phase: 1
- Dependensi: phase-1/task-01
- Estimasi: M
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menghubungkan proyek ke PostgreSQL lewat Prisma, membuat schema awal (auth & user), migrasi pertama, dan Prisma client singleton.

## Ruang Lingkup
- Install Prisma (versi stabil terbaru) dan inisialisasi.
- Prisma client singleton.
- Schema awal: User, UserProfile, Account, Session, VerificationToken, enum Role.
- Migrasi pertama.
- Script npm database.
- `docker-compose.yml` untuk PostgreSQL lokal (opsional tapi disarankan).
- Kerangka `prisma/seed.ts` kosong yang idempotent.

## Di Luar Ruang Lingkup
- Model program, donasi, zakat, dll. (ditambahkan di phase terkait).
- Isi seed (phase-9).

## Detail Spesifikasi
Konvensi schema:
- ID: `String @id @default(cuid())`.
- Timestamp: `createdAt DateTime @default(now())`, `updatedAt DateTime @updatedAt`.
- Nama model PascalCase singular; tabel di-map snake_case plural via `@@map` (contoh `@@map("users")`).

Enum:
```prisma
enum Role {
  USER
  ORGANIZER
  FUNDRAISER
  ADMIN
}
```

User (minimal):
- `id`, `name`, `email` (unique), `emailVerified`, `passwordHash` (nullable untuk OAuth masa depan), `image`, `role Role @default(USER)`, `isActive Boolean @default(true)`, timestamps.
- Catatan: satu user bisa punya kapabilitas organizer/fundraiser lewat profil terpisah di phase-6; field `role` menyimpan role utama. Jika perlu multi-role, catat keputusan di laporan.

UserProfile: `userId` unique, `phone`, `address`, `bio`, timestamps.

Account, Session, VerificationToken: mengikuti skema Prisma adapter Auth.js.

Index: `User.email`, `User.role`.

Prisma client singleton di `src/lib/db/prisma.ts` (cegah multiple instance saat hot reload).

Script:
- `db:migrate` → `prisma migrate dev`
- `db:deploy` → `prisma migrate deploy`
- `db:seed` → jalankan `prisma/seed.ts` (via tsx)
- `db:studio` → `prisma studio`
- `db:reset` → `prisma migrate reset` (**dev only**, tulis peringatan di docs)
- `postinstall` → `prisma generate`

Seed harus menolak berjalan jika `NODE_ENV=production` kecuali flag eksplisit `ALLOW_PROD_SEED=true`.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma`
- `prisma/migrations/*`
- `prisma/seed.ts`
- `src/lib/db/prisma.ts`
- `docker-compose.yml`
- `package.json`
- `docs/development.md` (bagian database)

## Acceptance Criteria
- [ ] `npm run db:migrate` membuat tabel di PostgreSQL lokal.
- [x] `npm run db:seed` berjalan tanpa error (seed kosong).
- [x] Seed menolak jalan di production tanpa flag.
- [x] Prisma client bisa diimport dari `@/lib/db/prisma`.
- [x] Lint, typecheck, build lulus.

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
- Ikuti dokumentasi resmi Prisma untuk versi yang dipakai (misal kebutuhan `prisma.config.ts` atau driver adapter pada versi terbaru).
- Butuh `DATABASE_URL` (didokumentasikan di task-03).
- Status dibiarkan **Sedang dikerjakan** karena PostgreSQL lokal / Docker daemon tidak aktif di lingkungan eksekusi saat ini sehingga `npm run db:migrate` terhadap DB live belum dijalankan; file migrasi awal `prisma/migrations/20261212000000_init/migration.sql` sudah dibuat via `prisma migrate diff` dan tervalidasi dengan `prisma validate`.