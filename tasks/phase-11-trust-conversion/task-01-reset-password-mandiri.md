# Task: Reset Password Mandiri via Email

## Metadata
- Phase: 11
- Dependensi: phase-1/task-06
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Mengganti halaman statis `/lupa-password` dengan alur reset password mandiri yang aman menggunakan token sekali pakai berbatas waktu melalui abstraksi layanan email.

## Ruang Lingkup
- Model/penyimpanan token reset password (`PasswordResetToken` dengan hash token & `expiresAt`).
- Abstraksi `EmailProvider` (`src/lib/email/`) dengan fallback mock/log di development (serupa pola `src/lib/midtrans/` dan `src/lib/ai/`).
- Halaman & form `/lupa-password` (minta tautan reset) dan `/reset-password` (atur password baru).
- Rate limiting per IP dan per email, serta invalidasi seluruh sesi aktif melalui increment `User.tokenVersion`.

## Di Luar Ruang Lingkup
- Login via OAuth / Magic Link.
- Verifikasi nomor WhatsApp via OTP.

## Detail Spesifikasi
**Skema Data (`prisma/schema.prisma`)**
- Model `PasswordResetToken`: `id`, `userId`, `tokenHash` (unik, SHA-256 dari raw token), `expiresAt` (maks 30 menit), `usedAt?`, `createdAt`.
- Index: `tokenHash`, `userId`, `expiresAt`.

**Keamanan & Validasi**
- Raw token minimal 32 byte acak (`crypto.randomBytes(32).toString("hex")`); hanya hash-nya yang disimpan di database.
- Respons permintaan reset password harus selalu generik (*"Jika email terdaftar, tautan reset telah dikirim"*) untuk mencegah email enumeration.
- Saat password baru berhasil disimpan di dalam `prisma.$transaction`:
  - Hash password baru dengan `bcryptjs` (cost ≥ 12).
  - Naikkan `User.tokenVersion` (+1) untuk mencabut sesi JWT lama.
  - Tandai `usedAt` pada token dan hapus/invalidasi token reset aktif lainnya milik user tersebut.
  - Catat ke `AuditLog` (`action: "USER_PASSWORD_RESET"`).
- Rate limit di `/lupa-password` dan `/reset-password`.

**UI (Mobile-only `max-w-[430px]`)**
- Form input email pada `/lupa-password` dengan loading, inline validation, dan state sukses generik.
- Form password baru + konfirmasi password pada `/reset-password?token=...` dengan penanganan token invalid/kedaluwarsa yang jelas.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/email/*` (`EmailProvider`, `MockEmailProvider`, factory env)
- `src/lib/validations/auth.ts`
- `src/features/auth/services/password-reset.ts`
- `src/features/auth/actions/auth-actions.ts`
- `src/app/(auth)/lupa-password/page.tsx`
- `src/app/(auth)/reset-password/page.tsx`
- `tests/unit/password-reset-validation.test.ts`
- `tests/integration/password-reset.test.ts`

## Acceptance Criteria
- [ ] Permintaan reset password tidak membocorkan apakah email terdaftar atau tidak.
- [ ] Token hanya valid sekali pakai dan ditolak setelah kedaluwarsa.
- [ ] Sesi lama otomatis tidak valid setelah reset password berhasil (`tokenVersion` naik).
- [ ] Fallback `EmailProvider` di development bekerja tanpa kredensial SMTP/provider eksternal.
- [ ] Lint, typecheck, test terkait lulus.

## Checklist Pengerjaan
- [ ] Baca prd.md, agents.md, dan task dependensi
- [ ] Periksa implementasi yang ada
- [ ] Buat rencana
- [ ] Implementasi
- [ ] Lint
- [ ] Typecheck
- [ ] Test terkait
- [ ] Perbaiki error
- [ ] Laporkan hasil

## Catatan
Seluruh variabel env baru untuk provider email wajib didokumentasikan di `.env.example` dan `docs/environment.md`.
