# Task: Transaction Management (Admin)

## Metadata
- Phase: 7
- Dependensi: phase-7/task-01, phase-3/task-05, phase-4/task-04
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Admin memantau donasi, zakat, dan pembayaran; melakukan rekonsiliasi; dan membuat koreksi lewat adjustment, bukan dengan mengubah transaksi.

## Ruang Lingkup
- Halaman `/admin/donasi` dan `/admin/zakat` (daftar dan detail).
- Tampilan webhook event dan ledger per transaksi.
- Tombol rekonsiliasi via Midtrans Status API.
- Pembuatan entri adjustment/reversal.

## Di Luar Ruang Lingkup
- Refund nyata ke donatur (dilakukan di dashboard Midtrans; sistem hanya mencatat).

## Detail Spesifikasi
**Daftar**: filter status, rentang tanggal, program, jenis zakat, guest/user, anonim; pencarian order ID atau nama; ekspor CSV opsional (batasi kolom, tanpa data sensitif berlebih, tercatat di audit log).

**Detail**: data transaksi, `PaymentTransaction`, timeline `PaymentWebhookEvent`, entri ledger terkait, atribusi fundraiser, audit log. Data kontak donor hanya untuk admin dan setiap tampilan lengkap tidak perlu dicatat, tetapi ekspor wajib dicatat.

**Rekonsiliasi**: tombol memanggil `reconcileTransaction(orderId)` yang sama dengan phase-3/task-05 (rate limit; hasil ditampilkan). Tidak ada tombol "ubah status jadi PAID" secara manual.

**Adjustment/Reversal**
- Untuk koreksi (mis. refund yang dicatat dari Midtrans, kesalahan pencatatan): admin membuat `FinancialLedger` bertipe `ADJUSTMENT`/`REFUND_OUT` dengan alasan wajib dan referensi ke transaksi asal.
- Entri bersifat immutable; koreksi atas koreksi dilakukan dengan entri baru.
- Nominal adjustment tidak boleh membuat saldo program atau kolektif menjadi negatif tanpa konfirmasi eksplisit dan alasan.
- Setelah adjustment, cache `Program.collectedAmount` dihitung ulang dari ledger/transaksi valid dalam transaction yang sama.
- Hanya `ADMIN`; seluruhnya dalam `$transaction` + audit log.

**Larangan**: tidak ada UI/API untuk mengubah `amount` transaksi `PAID` atau menghapus transaksi.

## File yang Akan Dibuat/Diubah
- `src/app/admin/donasi/page.tsx`, `src/app/admin/donasi/[id]/page.tsx`
- `src/app/admin/zakat/page.tsx`, `src/app/admin/zakat/[id]/page.tsx`
- `src/features/ledger/services/{create-adjustment.ts,recalculate-program-total.ts}`
- `src/app/api/admin/reconcile/route.ts`
- `tests/integration/admin-reconcile.test.ts`, `tests/integration/adjustment.test.ts`

## Acceptance Criteria
- [x] Admin bisa melihat detail lengkap beserta timeline webhook dan ledger.
- [x] Tidak ada cara mengubah status atau nominal `PAID` dari UI/API.
- [x] Adjustment membuat entri baru dan menghitung ulang agregasi dengan benar.
- [x] Ekspor tercatat di audit log.
- [x] Non-admin ditolak.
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
Pencatatan refund di sistem tidak berarti dana sudah dikembalikan; tampilkan label ini di UI agar tidak menyesatkan.