# Task: Payment Production (Midtrans)

## Metadata
- Phase: 10
- Dependensi: phase-10/task-02, phase-3/task-05
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Peralihan Midtrans dari sandbox ke production dengan pemeriksaan menyeluruh, tanpa risiko kehilangan atau menggandakan transaksi.

## Ruang Lingkup
- Checklist go-live pembayaran.
- Pengujian sandbox menyeluruh di staging.
- Konfigurasi production dan verifikasi.
- Prosedur rekonsiliasi harian.

## Di Luar Ruang Lingkup
- Pengajuan akun merchant Midtrans (proses bisnis lembaga di luar kode).

## Detail Spesifikasi
**Prasyarat (di luar kode, dicatat sebagai blocker)**: akun merchant production Midtrans sudah disetujui dan metode pembayaran yang diinginkan diaktifkan oleh Midtrans. Agent tidak boleh mengklaim go-live sebelum ini terpenuhi.

**Uji di staging (sandbox nyata)**
- Pembayaran sukses, pending, kedaluwarsa, gagal, dibatalkan untuk donasi dan zakat.
- Webhook sandbox benar-benar sampai ke URL staging; signature valid; idempotensi pada pengiriman ulang.
- Rekonsiliasi lewat Status API untuk transaksi yang webhook-nya terlambat/hilang.
- Catat hasil di `docs/payments-go-live.md` (tanggal, kasus, hasil). Jangan menulis hasil yang belum dijalankan.

**Konfigurasi production**
- Kredensial production terpisah dari sandbox; `MIDTRANS_IS_PRODUCTION=true`; `snap.js` production; mock dinonaktifkan (validasi env dari task-01).
- Atur URL Payment Notification (dan URL redirect finish/unfinish/error) di dashboard Midtrans production.
- Batas nominal, `expiry`, dan metode pembayaran sesuai keputusan lembaga.

**Pengamanan operasional**
- Rekonsiliasi terjadwal: job berkala (mis. tiap 15 menit) memeriksa transaksi `PENDING` yang lebih tua dari ambang dan memanggil `reconcileTransaction`; hasil anomali masuk log dan alert.
- Laporan harian: pencocokan total `PAID` sistem dengan laporan settlement Midtrans (manual oleh admin keuangan; sediakan halaman/ekspor pendukung).
- Uji produksi terkontrol dengan nominal kecil oleh pemilik (donasi nyata terkecil) setelah go-live, dengan rencana refund; dokumentasikan.
- Rencana insiden: webhook gagal, duplikasi, selisih nominal, penipuan; siapa bertindak dan bagaimana.

## File yang Akan Dibuat/Diubah
- `docs/payments-go-live.md`, `docs/payments.md`
- `src/features/payments/jobs/reconcile-pending.ts` dan endpoint/cron terjadwal yang dilindungi secret
- `tests/integration/reconcile-pending.test.ts`

## Acceptance Criteria
- [ ] Checklist go-live terisi dengan hasil uji staging yang sebenarnya.
- [ ] Job rekonsiliasi berjalan dan terlindungi dari akses publik.
- [ ] Mock tidak aktif di production.
- [ ] Rencana insiden tertulis.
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
- Butuh kredensial sandbox dan production Midtrans serta URL staging publik.
- Ketentuan hukum pengumpulan dana/zakat dan pajak di Indonesia perlu ditinjau lembaga dan penasihat hukum sebelum menerima dana nyata.