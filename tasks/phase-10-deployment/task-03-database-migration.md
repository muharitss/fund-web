# Task: Database Migration (Production)

## Metadata
- Phase: 10
- Dependensi: phase-10/task-02
- Estimasi: M
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Prosedur migrasi database production yang aman, dapat diulang, dan tidak destruktif, termasuk pembuatan admin pertama dan data awal non-demo.

## Ruang Lingkup
- Prosedur `prisma migrate deploy`.
- Skrip bootstrap production (admin pertama, kategori, data awal).
- Panduan rollback.

## Di Luar Ruang Lingkup
- Migrasi data dari sistem lain.

## Detail Spesifikasi
- Production hanya memakai `prisma migrate deploy`; **dilarang** `migrate dev`, `migrate reset`, atau `db push`. Tambahkan pengaman: skrip `db:reset` menolak berjalan jika `NODE_ENV=production` atau URL database tidak lokal.
- Urutan rilis: backup (task-07) → `migrate deploy` → deploy aplikasi. Migrasi yang kompatibel mundur (expand/contract) jika ada rilis tanpa downtime; dokumentasikan pola untuk kolom/tabel baru dan penghapusan.
- Tinjau setiap migrasi sebelum production: tidak ada `DROP` pada tabel keuangan; migrasi yang mengubah data keuangan wajib punya skrip verifikasi sebelum/sesudah (`db:verify-finance`).
- **Bootstrap** (`scripts/bootstrap-production.ts`), idempotent dan tanpa data demo:
  - Buat admin pertama dari variabel `BOOTSTRAP_ADMIN_EMAIL` dan kata sandi acak yang ditampilkan sekali (atau tautan setel kata sandi), wajib diganti saat login pertama.
  - Kategori program dan kategori artikel dasar.
  - `SiteSetting` kosong/netral (diisi lembaga lewat admin).
  - **Tidak** membuat konfigurasi zakat dengan nilai bawaan; admin wajib mengisi dengan sumber resmi sebelum kalkulator aktif.
- Rollback: karena migrasi bersifat maju, rollback berarti **restore dari backup** atau migrasi korektif; dokumentasikan langkah dan siapa yang berwenang memutuskan.
- Latih prosedur di staging dan catat hasilnya.

## File yang Akan Dibuat/Diubah
- `scripts/bootstrap-production.ts`
- `package.json` (script `db:deploy`, `bootstrap:prod`)
- `docs/database-migration.md`
- `tests/integration/bootstrap.test.ts` (idempotensi, tanpa data demo)

## Acceptance Criteria
- [ ] Prosedur tertulis dan diuji di staging (dokumen & uji otomatis `bootstrap.test.ts` lulus; eksekusi manual pada DB staging terpisah belum dijalankan).
- [x] Bootstrap idempotent dan tidak membuat data demo.
- [x] Perintah destruktif ditolak di production.
- [x] Panduan rollback tersedia.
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
Jangan menjalankan perintah apa pun terhadap database production dari sesi agent; langkah production dijalankan manual oleh pemilik dengan persetujuan.