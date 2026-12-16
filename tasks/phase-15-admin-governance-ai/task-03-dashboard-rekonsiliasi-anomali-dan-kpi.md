# Task: Dashboard Rekonsiliasi Anomali Webhook & KPI Platform

## Metadata
- Phase: 15
- Dependensi: phase-3/task-05, phase-7/task-01, phase-7/task-03
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menambahkan panel operasional untuk memantau anomali webhook pembayaran (`PaymentWebhookEvent`) dan menyajikan **KPI produk inti** dari `prd.md` secara langsung di `/admin`.

## Ruang Lingkup
- Panel **Anomali & Event Webhook** di `/admin/donasi` atau `/admin/rekonsiliasi` (menampilkan `PaymentWebhookEvent` berstatus `ANOMALY` / `REJECTED` beserta aksi tindak lanjut rekonsiliasi manual teraudit).
- Bagian **KPI Kesehatan Platform** pada `/admin` (`src/features/admin/services/get-overview.ts`):
  - Conversion rate checkout (`PAID` / total transaksi dibuat dalam 30 hari).
  - Median/rata-rata waktu penyelesaian pembayaran (`paidAt - createdAt`).
  - Persentase program `ACTIVE` yang memiliki minimal 1 `DistributionReport` `PUBLISHED`.
  - Daftar program aktif stagnan (belum ada transaksi atau update > 30 hari).

## Di Luar Ruang Lingkup
- Mengubah status `PAID` secara paksa tanpa verifikasi ke API status Midtrans / bukti resmi.

## Detail Spesifikasi
- Rekonsiliasi manual tetap memanggil `PaymentGateway.getTransactionStatus(orderId)` melalui service rekonsiliasi yang sudah ada (`src/features/payments/services/reconcile.ts`), bukan mengubah status dari input bebas UI.
- Masking payload webhook sensitif sebelum ditampilkan di UI admin bila terdapat field signature mentah.

## File yang Akan Dibuat/Diubah
- `src/features/admin/services/get-overview.ts`
- `src/features/payments/services/list-webhook-anomalies.ts`
- `src/app/admin/page.tsx`
- `src/app/admin/rekonsiliasi/page.tsx`
- `src/config/admin-navigation.ts`
- `tests/integration/admin-kpi-reconcile.test.ts`

## Acceptance Criteria
- [ ] KPI di `/admin` dihitung akurat dari data database aktual tanpa angka dummy.
- [ ] Event `ANOMALY`/`REJECTED` dapat ditinjau dan ditindaklanjuti via rekonsiliasi terverifikasi Midtrans.
- [ ] Lint, typecheck, test terkait lulus.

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
Jaga query overview tetap efisien dengan agregasi database/index yang ada agar load time `/admin` tidak melambat.
