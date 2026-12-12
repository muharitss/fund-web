# Task: Midtrans Snap

## Metadata
- Phase: 3
- Dependensi: phase-3/task-02, phase-1/task-03
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membuat transaksi Snap di server, menampilkan popup pembayaran di client, dan menyiapkan model pembayaran.

## Ruang Lingkup
- Model `PaymentTransaction`.
- Klien Midtrans server-side dengan abstraksi.
- Endpoint pembuatan token Snap.
- Integrasi `snap.js` di halaman donasi.
- Mock aman jika kredensial belum ada.

## Di Luar Ruang Lingkup
- Webhook dan perubahan status (task-05).

## Detail Spesifikasi
**PaymentTransaction**
- `id`, `orderId` unik, `provider` (`MIDTRANS`), `donationId?`, `zakatTransactionId?` (phase-4), `grossAmount Decimal(15,2)`, `currency` (`IDR`), `snapToken?`, `redirectUrl?`, `status DonationStatus`, `paymentType?`, `providerTransactionId?`, `expiresAt?`, `rawResponse Json?`, timestamps.
- Jangan simpan data kartu apa pun.

**Abstraksi** (`src/lib/midtrans`)
- Interface `PaymentGateway { createSnapTransaction, getTransactionStatus, verifySignature }`.
- Implementasi `MidtransGateway` (sandbox/production via `MIDTRANS_IS_PRODUCTION`).
- Implementasi `MockPaymentGateway` hanya aktif jika `MIDTRANS_SERVER_KEY` kosong **dan** `NODE_ENV !== "production"`; di production tanpa kunci → error konfigurasi yang jelas.

**Endpoint** `POST /api/payments/snap`
- Input: `donationId` (atau `orderId`). Muat donasi dari DB, pastikan `PENDING`.
- `gross_amount` diambil dari DB, bukan client.
- `transaction_details.order_id` = `orderId`; `item_details`: nama program (dipotong sesuai batas Midtrans); `customer_details` dari donor.
- Simpan `snapToken`; jika sudah ada token valid untuk donasi itu, kembalikan yang sama.
- Kembalikan hanya `{ snapToken }`.
- `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` dipakai memuat `snap.js` (sandbox vs production sesuai konfigurasi).
- Callback `onSuccess/onPending/onClose` di client **hanya** mengarahkan ke halaman status; tidak mengubah status apa pun.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/midtrans/{gateway.ts,midtrans-gateway.ts,mock-gateway.ts,index.ts}`
- `src/app/api/payments/snap/route.ts`
- `src/features/payments/services/create-snap.ts`
- `src/components/donation/pay-button.tsx`
- `docs/payments.md`
- `tests/unit/gateway-selection.test.ts`, `tests/integration/create-snap.test.ts`

## Acceptance Criteria
- [x] Token Snap dibuat dengan nominal dari DB.
- [x] Server key tidak muncul di bundle client.
- [x] Mock aktif di dev tanpa kunci, ditolak di production.
- [ ] Popup Snap muncul di sandbox (jika kredensial tersedia).
- [x] Callback client tidak mengubah status transaksi.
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
- Kredensial: `MIDTRANS_SERVER_KEY` dan `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` dari dashboard sandbox Midtrans.
- Periksa dokumentasi Midtrans terbaru untuk URL `snap.js` dan batas panjang field.
- Popup Snap belum diuji dengan kredensial sandbox nyata karena `MIDTRANS_SERVER_KEY` dan `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` belum tersedia di lingkungan eksekusi.