# Task: Environment Docs

## Metadata
- Phase: 10
- Dependensi: phase-9/task-13
- Estimasi: S
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Dokumentasi lengkap seluruh environment variable dan lingkungan (development, staging, production) agar siapa pun dapat men-deploy tanpa menebak.

## Ruang Lingkup
- Perbarui `docs/environment.md` dan `.env.example` agar sesuai kondisi akhir kode.
- Matriks variabel per lingkungan.
- Panduan penyiapan layanan eksternal.

## Di Luar Ruang Lingkup
- Mengisi kredensial nyata.
- Konfigurasi hosting (task-02).

## Detail Spesifikasi
- Audit: telusuri seluruh `process.env`/`env.*` di kode, pastikan setiap variabel ada di `.env.example` dan `docs/environment.md`, dan sebaliknya (tidak ada variabel yatim).
- Per variabel: nama, scope (server/client), wajib atau opsional per lingkungan, contoh nilai **fiktif**, cara memperoleh, dampak jika kosong.
- Matriks lingkungan:
  - **Development**: database lokal, Midtrans sandbox/mock, Cloudinary opsional, AI `none`/tiruan.
  - **Staging**: database terpisah, Midtrans **sandbox**, kredensial terpisah dari production.
  - **Production**: kredensial production, `MIDTRANS_IS_PRODUCTION=true`, tanpa mock, tanpa `ALLOW_PROD_SEED`.
- Panduan penyiapan: akun Midtrans (sandbox dan production, URL notifikasi webhook), Cloudinary (folder, preset, tipe privat untuk dokumen), penyedia AI, penyedia database, penyedia email (jika dipakai), store rate limit.
- Checklist "siap production" berisi variabel yang **wajib terisi** dan variabel yang **wajib tidak ada** (mis. `ALLOW_PROD_SEED`).
- Validasi env saat start: pada production, aplikasi gagal start jika variabel wajib production hilang atau jika mode mock aktif.

## File yang Akan Dibuat/Diubah
- `.env.example`, `docs/environment.md`
- `src/config/env.ts` (aturan khusus production)
- `tests/unit/env-production.test.ts`

## Acceptance Criteria
- [x] Tidak ada variabel yang dipakai kode tetapi tidak terdokumentasi (dan sebaliknya).
- [x] Production menolak start tanpa variabel wajib atau dengan mock aktif.
- [x] Tidak ada nilai rahasia nyata di dokumen.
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
Rotasi secret dan siapa yang berwenang menyimpannya perlu ditetapkan lembaga.