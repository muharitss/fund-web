# Checklist Go-Live Pembayaran (Midtrans)

> **Status saat ini:** **Sandbox Aktif di Vercel (`APP_ENV=staging`, `MIDTRANS_IS_PRODUCTION=false`)**.
> **Blocker Go-Live Production:** Akun merchant **Midtrans Production** resmi milik lembaga belum diaktifkan dan tinjauan kepatuhan hukum/pajak penghimpunan dana & zakat di Indonesia belum diselesaikan oleh lembaga. **Aplikasi belum boleh diklaim siap menerima dana nyata production sebelum blocker tersebut terpenuhi.**

---

## 1. Prasyarat Non-Kode (Wajib Sebelum Switch Production)
- [ ] Akun merchant **Midtrans Production** disetujui untuk lembaga resmi.
- [ ] Metode pembayaran (QRIS, Virtual Account, GoPay/e-wallet, dll.) aktif di akun Midtrans Production.
- [ ] Tinjauan hukum penghimpunan donasi/zakat & ketentuan perpajakan Indonesia selesai oleh penasihat lembaga.

---

## 2. Pengujian Staging (Midtrans Sandbox Nyata)

> Catatan kejujuran: Tabel di bawah mencatat skenario pengujian E2E terhadap Midtrans Sandbox di URL staging. Item yang belum dijalankan langsung ke Midtrans Sandbox ditulis **Belum dijalankan**.

| Skenario Uji | Cakupan | Status | Tanggal / Catatan |
|---|---|---|---|
| Donasi sukses (settlement) | `PAID`, `collectedAmount` & `donorCount` bertambah, `FinancialLedger` (`DONATION_IN`) | Belum dijalankan di Sandbox publik | Teruji di Vitest integration DB lokal (`tests/integration/db/backend-flows.test.ts`) |
| Zakat sukses (settlement) | `PAID`, `FinancialLedger` (`ZAKAT_IN`), terpisah dari donasi | Belum dijalankan di Sandbox publik | Teruji di Vitest (`tests/integration/webhook-zakat.test.ts`) |
| Pembayaran `PENDING` lalu selesai | Order tetap `PENDING` sampai webhook/reconcile | Belum dijalankan di Sandbox publik | — |
| Transaksi `EXPIRED` / `CANCEL` / `DENY` | Status berubah ke `EXPIRED`/`CANCELLED`/`FAILED` tanpa mengubah dana program | Belum dijalankan di Sandbox publik | Teruji di Vitest (`tests/integration/webhook-midtrans.test.ts`) |
| Webhook sampai & signature valid | HTTP 200 `APPLIED` dari `/api/webhooks/midtrans` | Belum dijalankan dari Midtrans Dashboard | Atur Notification URL di Sandbox Dashboard setelah deploy |
| Idempotensi webhook ganda | Pengiriman ulang menghasilkan `DUPLICATE`, nominal tidak dobel | Teruji otomatis (mock/DB) | Perlu verifikasi ulang dengan tombol *Resend Notification* di Sandbox Midtrans |
| Rekonsiliasi Status API | `/api/payments/reconcile` & `/api/cron/reconcile-pending` | Teruji otomatis (`tests/integration/reconcile-pending.test.ts`) | — |

---

## 3. Konfigurasi Saat Beralih ke Production Live

1. Set di Environment Variables Vercel (`production`):
   - `APP_ENV="production"`
   - `MIDTRANS_IS_PRODUCTION="true"`
   - `MIDTRANS_SERVER_KEY="<Live Mid-server-...>"`
   - `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY="<Live Mid-client-...>"`
   - `CRON_SECRET="<token acak kuat>"`
2. Di **Midtrans Production Dashboard → Settings → Configuration**:
   - **Payment Notification URL:** `https://<domain-production>/api/webhooks/midtrans`
   - **Finish / Unfinish / Error Redirect URL:** `https://<domain-production>/donasi` (atau biarkan aplikasi menangani redirect Snap)
3. Tetapkan batas nominal, expiry Snap, dan channel pembayaran sesuai kebijakan lembaga.
4. **Uji produksi terkontrol:** setelah go-live, pemilik melakukan 1 donasi nyata nominal terkecil (mis. Rp 10.000), verifikasi `PAID`, ledger, dan `npm run db:verify-finance`, lalu catat/refund sesuai prosedur akuntansi.

---

## 4. Rekonsiliasi Terjadwal & Laporan Harian

- **Job terjadwal (`src/features/payments/jobs/reconcile-pending.ts`):**
  - Endpoint `GET/POST /api/cron/reconcile-pending` dilindungi `Authorization: Bearer <CRON_SECRET>`.
  - Memeriksa transaksi donasi & zakat berstatus `PENDING` lebih lama dari 15 menit (maks 50 per batch) via Midtrans Status API.
  - Pada `vercel.json`, jadwal bawaan adalah `0 2 * * *` (harian, kompatibel paket Vercel Hobby). Pada Vercel Pro atau scheduler eksternal (mis. GitHub Actions / cron server), disarankan menjalankan setiap **15 menit** (`*/15 * * * *`).
- **Rekonsiliasi harian keuangan:**
  - Admin mengunduh ekspor transaksi dari `/api/admin/transactions/export` dan mencocokkan total `PAID` harian dengan laporan settlement Midtrans.
  - Jalankan `npm run db:verify-finance` setiap hari untuk memastikan seluruh 10 invarian keuangan tetap lulus.

---

## 5. Rencana Tanggap Insiden Pembayaran

| Insiden | PIC | Langkah Penanganan |
|---|---|---|
| Webhook gagal / terlambat | Tim Teknis | Cek status Midtrans, jalankan `/api/cron/reconcile-pending` atau tombol rekonsiliasi admin, perbaiki URL/Server Key bila 401. |
| Duplikasi notifikasi | Sistem (Otomatis) | `processPaymentEvent()` idempotent di dalam `prisma.$transaction` memakai kunci `providerEventKey`; verifikasi lewat `AuditLog` & `db:verify-finance`. |
| Selisih nominal (`ANOMALY`) | Admin Keuangan + Tim Teknis | Transaksi ditahan (tidak jadi `PAID`). Bandingkan dengan Dashboard Midtrans; refund lewat Midtrans jika perlu, catat di `AuditLog`. |
| Dugaan penipuan / brute-force | Tim Keamanan + Admin | Tinjau `AuditLog` & `payment_webhook_events` berstatus `REJECTED`; pastikan rate limit & `TRUST_PROXY_HEADERS` aktif; bekukan pencairan terkait. |
