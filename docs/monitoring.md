# Logging & Monitoring — Fund & Zakat

Dokumen ini menjelaskan standar logging terstruktur, pelacakan error, endpoint health, daftar alert operasional, dan retensi log.

---

## 1. Logger Terstruktur (`src/lib/logger.ts`)

Seluruh log aplikasi wajib memakai `createLogger(moduleName)` (format JSON satu baris per event):

```json
{
  "timestamp": "2026-12-14T00:00:00.000Z",
  "level": "info",
  "module": "webhook/midtrans",
  "message": "Signature tidak valid",
  "orderId": "DON-20261214-ABC123",
  "durationMs": 42,
  "meta": {}
}
```

### Aturan Redaksi Otomatis
`redactLogMeta()` otomatis menyensor data berikut sebelum keluar ke stdout/stderr:
- **Kredensial & token:** `password`, `passwordHash`, `token`, `snapToken`, `accessToken`, `refreshToken`, `serverKey`, `apiKey`, `apiSecret`, `signatureKey`, `secret`, `cronSecret`, `authorization`, `cookie`, `x-health-token` → `"[REDACTED]"`.
- **Nomor rekening:** `accountNumber`, `bankAccountNumber` → disamarkan menjadi `"•••• 1234"`.
- **Data pribadi donor & isi pesan AI:** `donorEmail`, `donorPhone`, `email`, `phone`, `whatsapp`, `aiMessage`, `userMessage`, `prompt`, `reply` → `"[REDACTED]"`.

---

## 2. Pelacakan Error (`src/lib/monitoring/error-tracker.ts`)

- **Status saat ini:** Antarmuka `ErrorTracker` (`captureAppError`) dan sanitasi metadata sudah tersedia dan membaca `SENTRY_DSN`. **SDK Sentry belum dipasang** pada bundle default; bila lembaga memilih Sentry sebagai layanan error tracking, pasang `@sentry/nextjs`, sambungkan ke `defaultErrorTracker`, pastikan `beforeSend` memakai `redactLogMeta()`, dan nonaktifkan publikasi source map (`hideSourceMaps: true`).
- Startup check (`src/instrumentation.ts`) memvalidasi `getServerEnv()` saat proses Node.js production menyala.

---

## 3. Health Check Endpoints

| Endpoint | Fungsi | Autentikasi | Respon |
|---|---|---|---|
| `GET /api/health` | Liveness check (proses Next.js aktif) | Publik | `200 { status: "ok", timestamp }` (`Cache-Control: no-store`) |
| `GET /api/health/ready` | Readiness check (koneksi PostgreSQL via `SELECT 1`) | Opsional token via `HEALTH_READY_TOKEN` (`Authorization: Bearer` atau `x-health-token`) | `200 { status: "ready", database: "ok" }` atau `503 { status: "not_ready", database: "error" }` |

Kedua endpoint tidak pernah membocorkan versi aplikasi, environment variables, atau pesan error internal database.

---

## 4. Daftar Alert Minimal & Uptime Monitoring

> **Status konfigurasi layanan eksternal:** Daftar alert di bawah merupakan **spesifikasi operasional siap pakai**. Pemasangan webhook/pager nyata ke layanan eksternal (mis. Vercel Log Drains, Better Stack, UptimeRobot, Slack/Email tim) **belum diaktifkan** dan wajib dikonfigurasi oleh pemilik sistem setelah penetapan penerima alert.

| Nama Alert | Kondisi / Ambang | Prioritas | Penerima (Ditentukan Lembaga) |
|---|---|---|---|
| Webhook Signature Failure Spike | `module="webhook/midtrans"` `Signature tidak valid` ≥ 5 kali / 10 menit | Tinggi | Tim Teknis / Keamanan |
| Payment Anomaly Detected | `outcome="ANOMALY"` (selisih nominal / mata uang) ≥ 1 kejadian | Kritis | Admin Keuangan + Tim Teknis |
| Webhook 5xx Error | Status 500 pada `/api/webhooks/midtrans` ≥ 1 kejadian | Kritis | Tim Teknis |
| Pending Transaction Stuck | Transaksi `PENDING` > 60 menit belum terselesaikan setelah rekonsiliasi | Tinggi | Admin Keuangan + Tim Teknis |
| Financial Invariant Failure | `npm run db:verify-finance` exit code ≠ 0 (jadwalkan harian) | Kritis | Admin Keuangan + CTO/Lead Engineer |
| Reconciliation Job Failure | `/api/cron/reconcile-pending` gagal / HTTP 5xx | Tinggi | Tim Teknis |
| Rate Limit / Auth Brute Force | Lonjakan HTTP 429 atau login gagal > 50 / 10 menit | Sedang | Tim Teknis / Keamanan |
| Readiness / Database Down | `GET /api/health/ready` gagal ≥ 2 cek berturut-turut | Kritis | Tim Teknis / DevOps |

### Uptime Monitoring
Pantau setiap 1–5 menit (hanya HTTP `GET`, tidak memicu transaksi):
1. `GET https://<domain>/` (status 200)
2. `GET https://<domain>/api/health` (status 200)
3. `GET https://<domain>/api/health/ready` (status 200, sertakan `x-health-token` jika diaktifkan)

---

## 5. Dashboard Ringkas & Retensi Log

- **Metrik utama yang dipantau harian:** transaksi `PAID`/jam, jumlah event webhook (`APPLIED`, `DUPLICATE`, `ANOMALY`, `REJECTED`), error rate API 5xx, dan latensi endpoint `/api/donations`, `/api/zakat`, `/api/webhooks/midtrans`.
- **Retensi log:**
  - **Log operasional** (stdout Vercel / Log Drain): retensi **30–90 hari** sesuai paket penyedia.
  - **AuditLog & FinancialLedger** (PostgreSQL): **immutable & permanen** untuk kepatuhan audit keuangan lembaga (terpisah dari log operasional).
