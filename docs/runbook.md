# Runbook Operasional — Fund & Zakat

Panduan cepat penanganan insiden production berdasarkan **gejala → penyebab umum → tindakan**.

---

## 1. Webhook Midtrans Gagal / Signature Ditolak (401)
- **Gejala:** Pembayaran sudah dibayar di Midtrans, namun status di aplikasi tetap `PENDING` dan log mencatat `Signature tidak valid`.
- **Penyebab umum:**
  1. Ketidakcocokan `MIDTRANS_SERVER_KEY` (mis. kunci Sandbox dipakai di Production atau sebaliknya).
  2. Webhook URL di dashboard Midtrans mengarah ke domain/preview lama yang terkena proteksi auth.
  3. Upaya spoofing payload dari pihak luar.
- **Tindakan:**
  1. Verifikasi `MIDTRANS_SERVER_KEY` dan `MIDTRANS_IS_PRODUCTION` di environment Vercel.
  2. Pastikan Payment Notification URL di dashboard Midtrans adalah `https://<domain-resmi>/api/webhooks/midtrans`.
  3. Untuk transaksi valid yang tertunda, jalankan rekonsiliasi manual dari dashboard Admin (`/admin/donasi` atau `POST /api/admin/reconcile`) atau panggil `POST /api/cron/reconcile-pending` dengan `CRON_SECRET`.

---

## 2. Anomali Nominal atau Mata Uang (`ANOMALY`)
- **Gejala:** Event webhook tercatat `ANOMALY` di `payment_webhook_events` dan `audit_logs`; status transaksi tidak berubah ke `PAID`.
- **Penyebab umum:** Payload modifikasi atau mismatch antara order di DB dan transaksi di Midtrans.
- **Tindakan:**
  1. **Jangan** ubah status transaksi secara manual di database.
  2. Cocokkan `orderId`, `gross_amount`, dan `transaction_id` langsung di Dashboard Midtrans.
  3. Bila benar ada selisih pembayaran atau indikasi penipuan, koordinasikan dengan admin keuangan dan lakukan refund melalui Midtrans serta catat di `AuditLog`.

---

## 3. Kegagalan Koneksi Database (`/api/health/ready` → 503)
- **Gejala:** `GET /api/health/ready` mengembalikan `503` dengan `database: "error"`.
- **Penyebab umum:** Connection pool penuh, penyedia PostgreSQL (Neon) mengalami gangguan/maintenance, atau `DATABASE_URL` salah.
- **Tindakan:**
  1. Cek status layanan Neon / PostgreSQL.
  2. Pastikan `DATABASE_URL` menggunakan endpoint `-pooler` dengan `sslmode=require`.
  3. Periksa log Vercel untuk error koneksi (`P1001` / timeout) dan pastikan tidak ada query lambat tanpa index.

---

## 4. Kegagalan Verifikasi Invarian Keuangan (`npm run db:verify-finance`)
- **Gejala:** Skrip `verify-finance` melaporkan pelanggaran pada salah satu dari 10 invarian.
- **Penyebab umum:** Pencatatan ledger tidak seimbang, koreksi manual, atau gangguan parsial di luar transaksi atomik.
- **Tindakan:**
  1. Bekukan sementara persetujuan pencairan dana baru di Admin.
  2. Identifikasi `programId` / `orderId` yang melanggar dari output `verify-finance`.
  3. Lakukan koreksi melalui mekanisme **ledger adjustment** resmi (immutable), bukan edit/hapus record transaksi.

---

## 5. Lonjakan Rate Limit (429) atau Percobaan Login Gagal
- **Gejala:** Pengguna melaporkan error 429 pada login, registrasi, donasi, atau AI chat.
- **Penyebab umum:** Serangan brute-force, spam bot, atau IP bersama (NAT/Wi-Fi acara) melewati ambang batas.
- **Tindakan:**
  1. Cek apakah `TRUST_PROXY_HEADERS="true"` aktif di Vercel agar IP asli klien terbaca (bukan semua request dianggap satu IP).
  2. Jika spam AI chat membebani kuota LLM, turunkan sementara `RATE_LIMIT_AI_DAILY_GLOBAL_MAX` atau set `AI_PROVIDER="none"` untuk fallback aman tanpa LLM.

---

## 6. Aplikasi Gagal Start di Production
- **Gejala:** Log startup (`src/instrumentation.ts`) melempar error `Konfigurasi environment production tidak valid`.
- **Penyebab umum:** Variabel wajib (`AUTH_SECRET` < 32 char, `MIDTRANS_SERVER_KEY` kosong, URL bukan `https://`, atau `ALLOW_PROD_SEED="true"`) salah dikonfigurasi.
- **Tindakan:** Perbaiki Environment Variables di Vercel sesuai `docs/environment.md` dan redeploy.
