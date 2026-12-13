# Task: Integration Tests

## Metadata
- Phase: 9
- Dependensi: phase-9/task-10
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menjamin alur backend lintas modul berjalan benar terhadap database nyata yang terisolasi.

## Ruang Lingkup
- Infrastruktur test DB.
- Skenario integrasi utama.

## Di Luar Ruang Lingkup
- Browser/e2e (task-12).

## Detail Spesifikasi
**Infrastruktur**
- Database PostgreSQL khusus test (Docker atau database terpisah) lewat `DATABASE_URL_TEST`; test **menolak berjalan** jika URL menunjuk ke database non-test (cek nama database/flag).
- Setiap suite memakai migrasi bersih dan reset antar test (truncate atau transaksi dibatalkan); tidak memakai seed demo kecuali fixture khusus.
- Payment gateway: `MockPaymentGateway`/payload webhook ditandatangani dengan kunci uji. Tidak ada transaksi pembayaran sungguhan.

**Skenario wajib**
- Auth: register, login, rate limit, akses terlarang per role.
- Program: buat → ajukan → review admin → aktif → muncul publik; ditolak → revisi.
- Donasi: buat donasi (guest dan user) → Snap (mock) → webhook `PAID` → total program, ledger, atribusi → webhook ganda tidak menggandakan.
- Webhook: signature salah, nominal berbeda, urutan event terbalik, transisi tidak valid.
- Zakat: transaksi → webhook → ledger zakat terpisah.
- Pencairan: pengajuan, balapan dua pengajuan, approval, paid, ledger.
- Penyaluran dan laporan: batas terhadap pencairan.
- Moderasi doa: hanya doa donasi `PAID` yang bisa disetujui; tampil publik hanya `APPROVED`.
- Otorisasi/IDOR: akses data user, organizer, dan dokumen milik pihak lain → 404/403.
- Adjustment dan rekonsiliasi.
- AI: chat endpoint dengan provider tiruan, rate limit.
- `verify-invariants` lulus setelah semua skenario.

## File yang Akan Dibuat/Diubah
- `tests/integration/**`, `tests/helpers/{db.ts,factories.ts,webhook.ts}`
- `vitest.integration.config.ts`
- `docker-compose.test.yml` (opsional)
- `package.json` (script `test:integration`)
- `docs/testing.md`

## Acceptance Criteria
- [x] Semua skenario wajib ada dan lulus (`tests/integration/db/backend-flows.test.ts`: 4/4 test lulus terhadap PostgreSQL test terisolasi).
- [x] Test menolak berjalan terhadap database non-test.
- [x] Tidak ada panggilan jaringan keluar.
- [x] Invarian keuangan lulus setelah suite.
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
Jika PostgreSQL tidak tersedia di lingkungan agent, laporkan bahwa suite belum dijalankan; jangan klaim lulus.