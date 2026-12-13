# Task: Rate Limiting

## Metadata
- Phase: 8
- Dependensi: phase-8/task-04, phase-1/task-06
- Estimasi: S
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membatasi penggunaan AI untuk mencegah penyalahgunaan dan biaya berlebih.

## Ruang Lingkup
- Rate limit pada `/api/ai/chat` per IP dan per user.
- Batas harian global opsional.
- Pesan batas yang jelas di UI.

## Di Luar Ruang Lingkup
- Billing atau kuota berbayar.

## Detail Spesifikasi
- Memakai abstraksi `src/lib/utils/rate-limit.ts` dari phase-1/task-06. Store in-memory hanya untuk dev; untuk production wajib store persisten/terdistribusi (mis. Redis atau tabel DB); dokumentasikan dan siapkan interface `RateLimitStore`.
- Batas bawaan (konstanta konfigurasi, dapat diubah via env `RATE_LIMIT_AI_*`): guest 10 pesan/10 menit per IP; user login 30 pesan/10 menit; batas harian global opsional (circuit breaker biaya).
- Kunci IP diambil dengan benar dari header proxy tepercaya (jangan percaya `X-Forwarded-For` mentah tanpa konfigurasi hosting; dokumentasikan).
- Respons `429` dengan `Retry-After`; UI menampilkan "Terlalu banyak permintaan, coba lagi dalam N detik".
- Pembatasan panjang input/output tetap berlaku (task-03).
- Permintaan yang ditolak rate limit tidak memanggil provider.
- Log kejadian limit (tanpa isi pesan).

## File yang Akan Dibuat/Diubah
- `src/lib/utils/rate-limit.ts` (tambah store interface)
- `src/features/ai-assistant/services/ai-rate-limit.ts`
- `src/app/api/ai/chat/route.ts`
- `tests/unit/rate-limit.test.ts`, `tests/integration/ai-rate-limit.test.ts`

## Acceptance Criteria
- [x] Batas guest dan user diterapkan dan teruji.
- [x] 429 menyertakan `Retry-After`.
- [x] Provider tidak dipanggil saat dibatasi.
- [x] Store persisten untuk production terdokumentasi.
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
Rate limit in-memory tidak efektif di lingkungan serverless multi-instance; pastikan ditangani di phase-10.