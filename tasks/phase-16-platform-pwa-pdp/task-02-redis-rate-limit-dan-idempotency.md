# Task: Aktivasi Redis Rate Limiter & Idempotency Terdistribusi

## Metadata
- Phase: 16
- Dependensi: phase-8/task-05, phase-10/task-02
- Estimasi: M
- Status: [x] Selesai | [ ] Sedang dikerjakan | [ ] Belum

## Tujuan
Menutup technical debt `MemoryRateLimitStore` dengan mengaktifkan rate limiter terdistribusi berbasis Redis (`src/lib/utils/rate-limit-redis.ts`) agar proteksi brute-force dan spam konsisten pada deployment multi-instance / serverless.

## Ruang Lingkup
- Penyempurnaan adapter Redis (`REDIS_URL` / Upstash REST atau TCP client — catat dependency jika menambah paket) dengan fallback aman ke `MemoryRateLimitStore` di development/test.
- Validasi konfigurasi env production di `src/config/env.ts` (peringatan atau syarat konfigurasi Redis bila multi-instance).
- Pengujian unit & integrasi perilaku window rate limit dan kegagalan koneksi Redis yang *fail-safe* (tidak membuat seluruh checkout lumpuh total atau tetap terukur sesuai kebijakan).

## Di Luar Ruang Lingkup
- Mengubah kontrak UI form donasi, zakat, atau AI chat.

## Detail Spesifikasi
- Seluruh pemanggil `rate-limit.ts` (login, register, lupa password, create donation, create zakat, reconcile, change password, AI chat, guest lookup, prayer amen) secara transparan memakai store yang dikonfigurasi melalui satu factory.
- Tambahkan header standar `Retry-After` / `X-RateLimit-Remaining` pada respons `429 Too Many Requests`.
- Update `.env.example` dan `docs/environment.md` untuk variabel koneksi Redis.

## File yang Akan Dibuat/Diubah
- `src/lib/utils/rate-limit.ts`
- `src/lib/utils/rate-limit-redis.ts`
- `src/config/env.ts`
- `.env.example`
- `docs/environment.md`
- `tests/unit/rate-limit-redis.test.ts`

## Acceptance Criteria
- [x] Rate limiter mendukung backend Redis saat env terisi dan fallback aman di development/test.
- [x] Seluruh endpoint kritis mengembalikan `429` dengan header `Retry-After` (dan `X-RateLimit-Remaining: 0`) saat batas terlampaui.
- [x] Lint, typecheck, test terkait lulus.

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
Jika menambah client library Redis (mis. `ioredis` atau `@upstash/redis`), dokumentasikan alasannya di laporan akhir sesuai `AGENTS.md`.
