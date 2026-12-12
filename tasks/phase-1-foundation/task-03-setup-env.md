# Task: Setup Environment Variables

## Metadata
- Phase: 1
- Dependensi: phase-1/task-02
- Estimasi: S
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menyediakan validasi environment variable yang aman, terpisah antara server dan client, beserta dokumentasinya.

## Ruang Lingkup
- `.env.example` lengkap tanpa nilai rahasia.
- Validasi env dengan Zod di `src/config/env.ts` (server) dan `src/config/env.client.ts` (client).
- Dokumentasi di `docs/environment.md`.

## Di Luar Ruang Lingkup
- Mengisi credential nyata.
- Integrasi Midtrans/Cloudinary/AI (phase masing-masing).

## Detail Spesifikasi
Variabel (wajib ✱, opsional di dev ○):

| Variabel | Scope | Keterangan |
|---|---|---|
| `DATABASE_URL` ✱ | server | Koneksi PostgreSQL |
| `AUTH_SECRET` ✱ | server | Secret Auth.js |
| `AUTH_URL` ○ | server | URL aplikasi untuk Auth.js |
| `APP_URL` ✱ | server | Base URL aplikasi |
| `NEXT_PUBLIC_APP_URL` ✱ | client | Base URL untuk share link |
| `MIDTRANS_SERVER_KEY` ○ | server | Secret, tidak boleh ke client |
| `MIDTRANS_IS_PRODUCTION` ○ | server | `false` default |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` ○ | client | Client key Snap |
| `CLOUDINARY_CLOUD_NAME` ○ | server | |
| `CLOUDINARY_API_KEY` ○ | server | |
| `CLOUDINARY_API_SECRET` ○ | server | Secret |
| `AI_PROVIDER` ○ | server | `none` default |
| `AI_API_KEY` ○ | server | Secret |
| `AI_MODEL` ○ | server | |
| `RATE_LIMIT_*` ○ | server | Konfigurasi rate limit (opsional) |

Aturan:
- `env.ts` hanya boleh diimport di kode server (tambahkan `import "server-only"`).
- Variabel opsional boleh kosong; modul terkait mendeteksi "belum dikonfigurasi" dan memakai fallback/mock yang jelas.
- Aplikasi gagal start dengan pesan jelas jika variabel wajib kosong.
- Helper `isMidtransConfigured()`, `isCloudinaryConfigured()`, `isAiConfigured()`.

## File yang Akan Dibuat/Diubah
- `.env.example`
- `src/config/env.ts`
- `src/config/env.client.ts`
- `docs/environment.md`
- `tests/unit/env.test.ts`

## Acceptance Criteria
- [x] Semua variabel terdokumentasi di `.env.example` dan `docs/environment.md`.
- [x] Secret tidak bisa diakses dari client component.
- [x] Error jelas jika variabel wajib kosong.
- [x] Helper `is*Configured()` teruji.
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
Jangan pernah commit `.env` atau `.env.local`.