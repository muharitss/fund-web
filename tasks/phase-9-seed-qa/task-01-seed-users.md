# Task: Seed Users

## Metadata
- Phase: 9
- Dependensi: phase-1/task-06, phase-6/task-05
- Estimasi: S
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menyediakan akun demo (admin, donatur, organizer, fundraiser) secara idempotent dan aman.

## Ruang Lingkup
- Struktur seed modular: `prisma/seed/index.ts` memanggil modul per entitas.
- Seed user dan profil terkait.

## Di Luar Ruang Lingkup
- Data transaksi dan konten (task berikutnya).

## Detail Spesifikasi
- Jumlah: 1 admin, 5 donatur, 3 organizer (`OrganizerProfile` berstatus `APPROVED`, 1 di antaranya contoh `SUBMITTED` untuk uji review), 3 fundraiser (`FundraiserProfile` + `referralCode`).
- Email memakai domain jelas demo, misalnya `@demo.fundzakat.test` (domain `.test` dicadangkan, tidak mengirim email nyata).
- Password demo: satu nilai dari env `SEED_DEMO_PASSWORD` (default hanya untuk dev, ditulis di `docs/development.md` dengan peringatan jangan dipakai di production); disimpan sebagai hash.
- Idempotent: `upsert` berdasarkan email; menjalankan ulang tidak menggandakan data.
- Seed **menolak** berjalan di production kecuali `ALLOW_PROD_SEED=true`; admin production dibuat lewat prosedur terpisah (phase-10/task-03), bukan akun demo.
- Dokumentasi tabel akun demo (email, role, kegunaan) di `docs/development.md`.
- Semua record demo ditandai (`isDemo` bila ada kolomnya, atau konvensi email demo).

## File yang Akan Dibuat/Diubah
- `prisma/seed/index.ts`, `prisma/seed/users.ts`, `prisma/seed/helpers.ts`
- `docs/development.md`
- `tests/integration/seed-users.test.ts` (idempotensi, hash)

## Acceptance Criteria
- [ ] `npm run db:seed` membuat jumlah user sesuai (kode & unit/integration mock siap; menunggu PostgreSQL lokal untuk eksekusi `db:seed`).
- [x] Menjalankan dua kali tidak menggandakan data (teruji via `tests/integration/seed-users.test.ts`).
- [x] Password tersimpan sebagai hash.
- [x] Seed menolak production tanpa flag.
- [x] Lint, typecheck, test lulus.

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
Seed lama `prisma/seed.dev-minimal.ts` digantikan; hapus hanya setelah seed baru memenuhi cakupannya dan catat di laporan.