# Integrasi Pembayaran (Midtrans Snap & Webhook)

## 1. Environment Variables

| Variabel | Scope | Keterangan |
|---|---|---|
| `MIDTRANS_SERVER_KEY` | Server only | Server Key dari dashboard Midtrans (Sandbox atau Production). **Jangan pernah** diberi prefix `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | Client & Server | Client Key untuk memuat `snap.js` di browser. |
| `MIDTRANS_IS_PRODUCTION` | Server & UI flag | `false` untuk Sandbox, `true` untuk Production. |

## 2. Endpoint & Script Snap

- **Sandbox Snap JS:** `https://app.sandbox.midtrans.com/snap/snap.js`
- **Production Snap JS:** `https://app.midtrans.com/snap/snap.js`
- **Sandbox Snap API:** `https://app.sandbox.midtrans.com/snap/v1/transactions`
- **Production Snap API:** `https://app.midtrans.com/snap/v1/transactions`
- **Sandbox Status API:** `https://api.sandbox.midtrans.com/v2/{order_id}/status`
- **Production Status API:** `https://api.midtrans.com/v2/{order_id}/status`

## 3. Mode Mock Development

Jika `MIDTRANS_SERVER_KEY` kosong:
- Pada `NODE_ENV !== "production"`, `getPaymentGateway()` otomatis memilih `MockPaymentGateway`.
- Pada `NODE_ENV === "production"`, `getPaymentGateway()` melempar `MidtransConfigError` dan menolak beroperasi tanpa kredensial nyata.
- Di mode mock development, halaman status `/donasi/status/[orderId]` menampilkan panel simulasi (`POST /api/payments/dev-simulate`) untuk menguji alur `PAID`, `FAILED`, dan `EXPIRED` melalui `processPaymentEvent()` yang sama dengan webhook. Endpoint simulasi mengembalikan `404` di production atau ketika Midtrans sudah terkonfigurasi.

## 4. Webhook Midtrans

- URL Notification Webhook di Dashboard Midtrans: `https://<domain-anda>/api/webhooks/midtrans`
- Verifikasi signature menggunakan `SHA512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)` dengan perbandingan waktu-konstan (`timingSafeEqual`).
- Signature tidak valid → HTTP `401` dan dicatat di `payment_webhook_events` dengan hasil `REJECTED`.
- Validasi silang nominal (`gross_amount`) dan mata uang (`IDR`): ketidakcocokan dicatat sebagai `ANOMALY` di `payment_webhook_events` dan `audit_logs` tanpa mengubah status transaksi.
- Status donasi dan agregasi `collected_amount` / `donor_count` program serta entri `financial_ledgers` (`DONATION_IN`) hanya berubah sekali di dalam satu `prisma.$transaction`.

## 5. Rekonsiliasi Terjadwal & Go-Live

- Job rekonsiliasi batch untuk transaksi `PENDING` tersedia di `src/features/payments/jobs/reconcile-pending.ts` dan dipicu melalui `GET`/`POST /api/cron/reconcile-pending` (dilindungi `Authorization: Bearer <CRON_SECRET>`).
- Daftar periksa transisi dari Sandbox ke Production serta rencana insiden tercantum di `docs/payments-go-live.md`.
