# Task: Webhook Midtrans

## Metadata
- Phase: 3
- Dependensi: phase-3/task-04
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Satu-satunya jalur yang mengubah status pembayaran: webhook terverifikasi, idempotent, dan tercatat.

## Ruang Lingkup
- Endpoint `POST /api/webhooks/midtrans`.
- Model `PaymentWebhookEvent`, `FinancialLedger`, `AuditLog` (dasar).
- Verifikasi signature, validasi order/nominal/status.
- Update status + agregasi program dalam satu DB transaction.
- Rekonsiliasi via Midtrans status API.

## Di Luar Ruang Lingkup
- UI admin transaksi (phase-7/task-03).
- Webhook zakat (memakai jalur yang sama, diperluas di phase-4/task-04).

## Detail Spesifikasi
**Verifikasi signature**: `SHA512(order_id + status_code + gross_amount + ServerKey)` dibandingkan dengan `signature_key` memakai perbandingan waktu-konstan (`timingSafeEqual`). Tidak cocok → 401 dan catat event sebagai `REJECTED`.

**Alur**
1. Baca body mentah, parse, verifikasi signature.
2. Simpan `PaymentWebhookEvent` (`orderId`, `transactionStatus`, `payload Json`, `signatureValid`, `processedAt?`, `result`) — idempotensi berdasarkan kombinasi unik (`orderId`, `transactionStatus`, `transactionId`/`statusCode`).
3. Cari `PaymentTransaction` + `Donation` berdasarkan `order_id`; tidak ada → 404 (log).
4. **Validasi silang**: `gross_amount` sama dengan `amount` di DB, `currency` IDR; beda → tandai anomali, jangan ubah status, buat audit log, beri respons yang tidak memicu retry tanpa batas (200 dengan tanda anomali, di-alert di log).
5. Mapping status Midtrans:
   - `settlement`, atau `capture` dengan `fraud_status=accept` → `PAID`
   - `pending` → `PENDING`
   - `deny`, `failure` → `FAILED`
   - `expire` → `EXPIRED`
   - `cancel` → `CANCELLED`
   - `refund`, `partial_refund`, `chargeback` → `REFUNDED` (alur reversal)
6. **Transisi valid saja**: `PENDING → PAID/FAILED/EXPIRED/CANCELLED`; `PAID → REFUNDED`. Tidak boleh `PAID → PENDING/FAILED`. Event terlambat/berurutan terbalik diabaikan aman.
7. Dalam `prisma.$transaction`:
   - update `PaymentTransaction` dan `Donation`,
   - saat pertama kali `PAID`: set `paidAt`, naikkan `Program.collectedAmount` dan `donorCount` (hanya sekali — dijaga status sebelumnya + kondisi `updateMany where status = PENDING`),
   - tulis `FinancialLedger` entri `DONATION_IN` (immutable),
   - tulis `AuditLog`.
8. Respons 200 setelah diproses (atau sudah pernah diproses).

**Model**
- `PaymentWebhookEvent`: id, orderId, transactionStatus, payload, signatureValid, result (`PROCESSED | DUPLICATE | REJECTED | ANOMALY | IGNORED`), createdAt, processedAt.
- `FinancialLedger`: id, `entryType` (`DONATION_IN | ZAKAT_IN | REFUND_OUT | WITHDRAWAL_OUT | ADJUSTMENT`), `fundType` (`DONATION | ZAKAT`), `amount Decimal` (positif/negatif sesuai tipe), `programId?`, `referenceType`, `referenceId`, `description`, `createdAt`. Tanpa update/delete di kode aplikasi.
- `AuditLog`: id, `actorId?`, `actorType` (`USER | ADMIN | SYSTEM | WEBHOOK`), `action`, `entityType`, `entityId`, `before Json?`, `after Json?`, `ip?`, `createdAt`.

**Rekonsiliasi**: service `reconcileTransaction(orderId)` memanggil Midtrans Status API lalu memakai fungsi pemrosesan yang sama dengan webhook (satu sumber logika). Dipakai oleh task-06 dan admin.

**Log**: log terstruktur tanpa menulis server key atau data sensitif.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/app/api/webhooks/midtrans/route.ts`
- `src/features/payments/services/{verify-signature.ts,process-payment-event.ts,reconcile.ts,status-map.ts}`
- `src/features/audit/services/write-audit-log.ts`
- `src/features/ledger/services/*`
- `tests/unit/signature.test.ts`, `tests/unit/status-map.test.ts`
- `tests/integration/webhook-midtrans.test.ts` (signature salah, duplikat, nominal beda, urutan event, transisi tak valid, double-count)

## Acceptance Criteria
- [ ] Signature salah ditolak dan tidak mengubah data.
- [ ] Webhook dikirim dua kali tidak menggandakan `collectedAmount`, ledger, atau donor count.
- [ ] Nominal tidak cocok tidak mengubah status.
- [ ] Transisi tidak valid diabaikan.
- [ ] Semua perubahan dalam satu DB transaction.
- [ ] Ledger dan audit log tertulis untuk transisi `PAID`.
- [ ] Rekonsiliasi memakai logika yang sama.
- [ ] Lint, typecheck, test lulus.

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
- Uji lokal memakai payload tiruan yang ditandatangani dengan server key uji; webhook sandbox nyata butuh URL publik (mis. tunnel) dan diatur di dashboard Midtrans. Jangan klaim sudah teruji end-to-end jika belum.
- Cocokkan daftar status/field dengan dokumentasi Midtrans terbaru.