# Konfigurasi Environment Variables — Fund & Zakat

Salin `.env.example` menjadi `.env` (atau `.env.local`) untuk pengembangan lokal. Jangan pernah commit file `.env` atau `.env.local` ke repository.

## Daftar Variabel

| Variabel | Scope | Wajib | Default / Keterangan |
|---|---|---|---|
| `DATABASE_URL` | Server | Ya | Connection string PostgreSQL |
| `AUTH_SECRET` | Server | Ya | Secret Auth.js untuk signing JWT/session |
| `AUTH_URL` | Server | Opsional | Base URL Auth.js (`http://localhost:3000` di dev) |
| `APP_URL` | Server | Ya | Base URL aplikasi di server |
| `NEXT_PUBLIC_APP_URL` | Client | Ya | Base URL publik untuk share link / referral |
| `MIDTRANS_SERVER_KEY` | Server | Opsional di dev | Secret key Midtrans; tidak boleh diekspos ke client |
| `MIDTRANS_IS_PRODUCTION` | Server | Opsional | `false` default |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | Client | Opsional di dev | Client key Midtrans Snap |
| `CLOUDINARY_CLOUD_NAME` | Server | Opsional di dev | Nama cloud Cloudinary |
| `CLOUDINARY_API_KEY` | Server | Opsional di dev | API key Cloudinary |
| `CLOUDINARY_API_SECRET` | Server | Opsional di dev | Secret Cloudinary; tidak boleh diekspos ke client |
| `AI_PROVIDER` | Server | Opsional | `none` default (`none`, `openai`, `gemini`, `anthropic`) |
| `AI_API_KEY` | Server | Opsional | Secret API key provider AI |
| `AI_MODEL` | Server | Opsional | Nama model AI yang digunakan |
| `RATE_LIMIT_LOGIN_MAX` | Server | Opsional | Default `5` percobaan per window |
| `RATE_LIMIT_LOGIN_WINDOW_MS` | Server | Opsional | Default `900000` (15 menit) |
| `RATE_LIMIT_REGISTER_MAX` | Server | Opsional | Default `3` percobaan per window |
| `RATE_LIMIT_REGISTER_WINDOW_MS` | Server | Opsional | Default `3600000` (1 jam) |

## Generate `AUTH_SECRET`

```bash
npx auth secret
# atau
openssl rand -base64 32
```

## Validasi & Fallback

- `src/config/env.ts` dilindungi `import "server-only"` sehingga tidak dapat diimpor di Client Component.
- Variabel wajib yang kosong menyebabkan `getServerEnv()` / `getClientEnv()` melempar error dengan nama variabel yang bermasalah.
- Layanan eksternal bersifat opsional saat development; helper `isMidtransConfigured()`, `isCloudinaryConfigured()`, dan `isAiConfigured()` dipakai modul terkait untuk memilih fallback/mock yang aman saat kredensial belum diisi.
