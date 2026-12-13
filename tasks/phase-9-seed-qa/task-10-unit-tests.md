# Task: Unit Tests

## Metadata
- Phase: 9
- Dependensi: phase-9/task-09
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menutup celah cakupan unit test pada logika bisnis inti dan menetapkan ambang cakupan.

## Ruang Lingkup
- Audit test yang sudah ada per task.
- Tambah test untuk modul yang belum tercakup.
- Konfigurasi laporan cakupan.

## Di Luar Ruang Lingkup
- Test integrasi dan e2e (task berikutnya).

## Detail Spesifikasi
Modul yang wajib tercakup:
- Kalkulator zakat (tiga jenis, kasus batas).
- Progress dan sisa hari program.
- Agregasi total dan saldo tersedia.
- Validasi donasi, zakat, program, pencairan.
- Peta transisi status (program, donasi/pembayaran, pencairan, verifikasi).
- Verifikasi signature Midtrans dan mapping status.
- Pembuatan `orderId`, slug, referral code.
- Rate limiter, redaksi audit, sanitasi HTML, normalisasi telepon.
- Guard permission (role vs aksi).
- Query validation, format Rupiah dan tanggal (Asia/Jakarta).

Aturan: test deterministik (tanpa jaringan, tanpa jam nyata; gunakan fake timers), tanpa ketergantungan antar test, nama test dalam bahasa Indonesia yang deskriptif. Ambang cakupan awal pada modul `features/**/services` dan `lib/**` (mis. 80% garis) dan dicatat di `vitest.config.ts`; ambang realistis, jangan menulis test kosong demi angka.

## File yang Akan Dibuat/Diubah
- `tests/unit/**`
- `vitest.config.ts` (coverage)
- `docs/testing.md`

## Acceptance Criteria
- [x] Semua modul di daftar memiliki test.
- [x] `npm run test` dan `npm run test:coverage` lulus.
- [x] Ambang cakupan terpasang.
- [x] Tidak ada test yang bergantung jaringan atau waktu nyata.
- [x] Lint, typecheck lulus.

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
Laporkan angka cakupan hasil eksekusi sebenarnya.