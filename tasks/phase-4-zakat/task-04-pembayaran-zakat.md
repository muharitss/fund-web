# Task: Pembayaran Zakat

## Metadata
- Phase: 4
- Dependensi: phase-4/task-03, phase-3/task-04, phase-3/task-05
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menghubungkan transaksi zakat ke Midtrans Snap dan memperluas webhook agar memproses zakat lewat jalur yang sama.

## Ruang Lingkup
- Snap untuk `ZakatTransaction`.
- Perluasan `process-payment-event` ke zakat.
- Ledger `ZAKAT_IN` dengan `fundType = ZAKAT`.
- Halaman status zakat.

## Di Luar Ruang Lingkup
- Penyaluran zakat (distribusi ke mustahik) di luar MVP; hanya pencatatan masuk dan laporan (phase-7/task-06).

## Detail Spesifikasi
- Endpoint Snap yang ada menerima `orderId` berprefix `ZKT-` dan memuat `ZakatTransaction`; `gross_amount` dari DB.
- Webhook: cari `PaymentTransaction` lalu tentukan entitas (donasi atau zakat) dari relasi, bukan dari tebakan string.
- Saat pertama `PAID`: update `ZakatTransaction`, tulis `FinancialLedger` (`ZAKAT_IN`, `fundType ZAKAT`), audit log. **Tidak** menyentuh `Program`.
- Semua aturan idempotensi, validasi nominal, dan transisi status dari phase-3/task-05 berlaku sama.
- Halaman status `/zakat/status/[orderId]` (struktur seperti donasi: data minimal, polling, rekonsiliasi).
- Refactor logika bersama menjadi satu pipeline agar tidak ada duplikasi business logic.

## File yang Akan Dibuat/Diubah
- `src/features/payments/services/process-payment-event.ts`
- `src/features/payments/services/create-snap.ts`
- `src/app/(public)/zakat/status/[orderId]/page.tsx`
- `tests/integration/webhook-zakat.test.ts` (PAID, duplikat, nominal beda, ledger zakat terpisah)

## Acceptance Criteria
- [ ] Pembayaran zakat melalui Snap berjalan (mock atau sandbox).
- [ ] Webhook zakat idempotent.
- [ ] Ledger zakat bertipe `ZAKAT` dan terpisah dari donasi.
- [ ] Tidak ada duplikasi logika antara donasi dan zakat.
- [ ] Test webhook donasi yang sudah ada tetap lulus.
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
Kredensial sama dengan phase-3/task-04. Jangan klaim sandbox berhasil tanpa pengujian nyata.