# Task: Kwitansi Donasi & Bukti Setor Zakat (BSZ) PDF

## Metadata
- Phase: 11
- Dependensi: phase-3/task-07, phase-4/task-05, phase-7/task-10
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menyediakan dokumen resmi **Kwitansi Donasi** dan **Bukti Setor Zakat (BSZ)** dalam format PDF yang dapat diunduh untuk transaksi berstatus `PAID`, lengkap dengan halaman publik verifikasi QR keaslian dokumen.

## Ruang Lingkup
- Generator PDF server-side untuk Donasi (`Donation`) dan Zakat (`ZakatTransaction`).
- Endpoint unduh terproteksi kepemilikan (`/api/receipts/[orderId]`).
- Halaman publik verifikasi keaslian dokumen (`/verifikasi-dokumen/[orderId]`) via QR code.
- Tombol unduh di `/akun/riwayat/[id]`, `/akun/riwayat/zakat/[id]`, serta `/donasi/status/[orderId]` & `/zakat/status/[orderId]`.

## Di Luar Ruang Lingkup
- Penerbitan faktur pajak resmi DJP.
- Mengarang nomor SK/NPWP lembaga di template (hanya menggunakan data dari `SiteSetting` jika sudah diisi admin).

## Detail Spesifikasi
**Aturan Dokumen**
- Hanya tersedia jika status transaksi === `PAID`. Transaksi `PENDING`, `FAILED`, `EXPIRED`, `CANCELLED`, atau `REFUNDED` wajib ditolak (`400`/`403`).
- Konten Kwitansi Donasi vs Bukti Setor Zakat (BSZ) dipisah dengan label yang tegas:
  - Nomor dokumen deterministik (mis. `KW-DON-<orderId>` atau `BSZ-<orderId>`).
  - Nama lembaga, alamat, logo dari `SiteSetting`.
  - Nama donatur/muzakki (menghormati flag `isAnonymous` bila diperlukan opsi tampilan, namun untuk keperluan arsip pribadi tetap menampilkan nama pembayar resmi di dokumen terautentikasi).
  - Nominal dalam Rupiah (`formatRupiah` dari `Decimal(15,2)`), metode pembayaran, waktu bayar `Asia/Jakarta`, serta jenis program / jenis zakat (`ZAKAT_TYPE_LABELS`).
  - QR code mengarah ke `/verifikasi-dokumen/[orderId]`.

**Keamanan Akses**
- Untuk user login: cek `donation.userId === currentUser.id` (atau `ADMIN`).
- Untuk guest di halaman status: wajib menyertakan token/tanda bukti akses transaksi atau verifikasi ringan agar tidak sembarang orang bisa mengunduh kwitansi ber-PII hanya dengan menebak `orderId`.
- Halaman `/verifikasi-dokumen/[orderId]` hanya menampilkan status keabsahan (*Sah / Terverifikasi PAID*), tanggal bayar, jenis dana, dan nominal — **tanpa menampilkan email/telepon/alamat lengkap donatur**.

## File yang Akan Dibuat/Diubah
- `src/features/receipts/services/build-receipt-data.ts`
- `src/features/receipts/services/render-receipt-pdf.ts`
- `src/app/api/receipts/[orderId]/route.ts`
- `src/app/(public)/verifikasi-dokumen/[orderId]/page.tsx`
- `src/app/(user)/akun/riwayat/[id]/page.tsx`
- `src/app/(user)/akun/riwayat/zakat/[id]/page.tsx`
- `src/components/donation/status-card.tsx`
- `src/components/zakat/zakat-status-card.tsx`
- `tests/integration/receipts.test.ts`

## Acceptance Criteria
- [x] PDF hanya terbit untuk transaksi berstatus `PAID`.
- [x] Pemisahan format Kwitansi Donasi dan Bukti Setor Zakat (BSZ) jelas.
- [x] QR verifikasi di `/verifikasi-dokumen/[orderId]` menampilkan validitas tanpa membocorkan PII sensitif.
- [x] Penambahan library PDF/QR (jika ada) dicatat alasannya di catatan task.
- [x] Lint, typecheck, test terkait lulus.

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
Catat dependency generator PDF/QR yang dipilih di laporan sesi sesuai aturan `AGENTS.md` bagian D.
Dependency ditambahkan: `pdf-lib` (generator PDF pure-JS lintas runtime tanpa binary native) dan `qrcode` + `@types/qrcode` (generator QR PNG tersemat pada PDF).
