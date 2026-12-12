# Task: Authentication

## Metadata
- Phase: 1
- Dependensi: phase-1/task-02, phase-1/task-03, phase-1/task-05
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menyediakan registrasi, login, logout, session, proteksi route, dan role-based access yang aman di server.

## Ruang Lingkup
- Auth.js (NextAuth v5) dengan Credentials provider + Prisma adapter.
- Halaman `/masuk`, `/daftar`, `/lupa-password`.
- Password hashing.
- Helper authorization server-side.
- Proteksi route `(user)`, `(organizer)`, `admin`.
- Rate limit login & register.

## Di Luar Ruang Lingkup
- OAuth (Google, dsb.) — bisa ditambah nanti.
- Pengiriman email reset password nyata (jika layanan email belum ada).

## Detail Spesifikasi
**Register** (`/daftar`)
- Field: nama (2–100 karakter), email (valid, unik, lowercase), password (min 8, mengandung huruf dan angka), konfirmasi password.
- Role default `USER`. Role **tidak** bisa dikirim dari client.
- Password di-hash bcrypt cost 12 (atau argon2id; pilih satu dan catat).
- Pesan error generik untuk email sudah terdaftar tidak boleh membocorkan informasi berlebih.

**Login** (`/masuk`)
- Email + password. Pesan error generik: "Email atau password salah".
- User `isActive=false` tidak bisa login.
- Mendukung `callbackUrl` (hanya path internal, cegah open redirect).
- Credentials provider mewajibkan session strategy `jwt`; sertakan `id` dan `role` di token & session.

**Logout**: hapus session, redirect ke `/`.

**Lupa password**
- Jika layanan email belum dikonfigurasi: tampilkan instruksi menghubungi admin via WhatsApp; jangan buat tombol palsu.
- Jika dikonfigurasi (task lanjutan): token berlaku 1 jam, sekali pakai.

**Authorization helpers** (`src/lib/auth/guards.ts`)
- `getCurrentUser()` — user atau null.
- `requireUser()` — lempar/redirect jika belum login.
- `requireRole(...roles)` — cek role di server.
- Dipakai di server component, server action, dan route handler.

**Proteksi route**
- Middleware: redirect belum login dari `/akun/*` (kecuali `/akun` guest state), `/organizer/*`, `/admin/*` ke `/masuk?callbackUrl=...`.
- Middleware hanya lapisan pertama; setiap halaman/aksi tetap memanggil guard server-side.
- `/admin/*` hanya `ADMIN`. Non-admin → 403/redirect.

**Rate limit**
- Login: maks 5 percobaan / 15 menit per kombinasi IP + email.
- Register: maks 3 / jam per IP.
- Implementasi abstraksi `src/lib/utils/rate-limit.ts` (in-memory untuk dev, siap diganti store persisten seperti Redis di production; catat di docs).

## File yang Akan Dibuat/Diubah
- `src/lib/auth/config.ts`, `src/lib/auth/index.ts`, `src/lib/auth/guards.ts`, `src/lib/auth/password.ts`
- `src/app/api/auth/[...nextauth]/route.ts`
- `src/middleware.ts`
- `src/lib/validations/auth.ts`
- `src/features/auth/*` (actions, services)
- `src/app/(auth)/masuk/page.tsx`, `daftar/page.tsx`, `lupa-password/page.tsx`
- `src/lib/utils/rate-limit.ts`
- `tests/unit/password.test.ts`, `tests/unit/guards.test.ts`, `tests/integration/auth.test.ts`

## Acceptance Criteria
- [x] User bisa daftar, login, logout.
- [x] Password tersimpan dalam bentuk hash.
- [x] Field `role` dari client diabaikan saat register.
- [x] User non-admin tidak bisa mengakses `/admin` maupun endpoint admin.
- [x] `callbackUrl` eksternal ditolak.
- [x] Rate limit login aktif dan teruji.
- [x] Form memiliki loading & error state.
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
- Butuh `AUTH_SECRET` (generate dengan `npx auth secret` atau `openssl rand -base64 32`).
- Akun admin pertama dibuat lewat seed (phase-9/task-01); sementara boleh via script seed minimal yang dicatat di docs.
- Verifikasi alur registrasi/login pada sesi ini dijalankan melalui Vitest integration test (`tests/integration/auth.test.ts`) dengan repository in-memory karena server PostgreSQL lokal belum aktif.