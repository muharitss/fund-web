# Task: Seed Financial Consistency

## Metadata
- Phase: 9
- Dependensi: phase-9/task-03, phase-9/task-04, phase-9/task-06
- Estimasi: M
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Skrip verifikasi yang membuktikan seluruh data keuangan seed (dan data nyata) konsisten, dapat dijalankan kapan saja.

## Ruang Lingkup
- Perintah `npm run db:verify-finance`.
- Laporan invarian yang dilanggar.

## Di Luar Ruang Lingkup
- Perbaikan otomatis data (skrip hanya membaca dan melaporkan).

## Detail Spesifikasi
Invarian yang diperiksa:
1. `Program.collectedAmount` = Σ donasi `PAID` − Σ refund program tersebut; `donorCount` sesuai.
2. Tiap donasi `PAID` memiliki tepat satu ledger `DONATION_IN` dan `paidAt` terisi.
3. Tiap zakat `PAID` memiliki tepat satu ledger `ZAKAT_IN` berjenis `ZAKAT`; tidak ada zakat di total program.
4. Tidak ada transaksi `PENDING/FAILED/EXPIRED/CANCELLED` yang menambah total.
5. Σ pencairan `PAID` ≤ Σ dana masuk program; saldo tersedia tidak negatif.
6. Σ penyaluran per program ≤ Σ pencairan `PAID`; `totalDistributed` laporan = Σ penyaluran terkait.
7. Atribusi fundraiser: satu donasi paling banyak satu atribusi, hanya ke donasi `PAID`, referral cocok program.
8. Doa `APPROVED` hanya dari donasi `PAID`.
9. `orderId` unik; tidak ada duplikat webhook event yang diproses dua kali.
10. Semua data seed bertanda demo; tidak ada `orderId` demo yang sama dengan format order nyata.
- Keluaran: ringkasan lulus/gagal per invarian, daftar entitas yang melanggar, exit code non-nol jika ada pelanggaran.
- Dijalankan otomatis di akhir `db:seed` (dev) dan tersedia untuk production sebagai skrip baca-saja.
- Dipanggil juga oleh test integrasi.

## File yang Akan Dibuat/Diubah
- `scripts/verify-finance.ts`
- `src/features/ledger/services/verify-invariants.ts`
- `package.json` (script `db:verify-finance`)
- `tests/integration/verify-finance.test.ts` (termasuk kasus pelanggaran yang disengaja pada data uji)

## Acceptance Criteria
- [ ] Seluruh 10 invarian diperiksa dan lulus pada data seed (teruji via `tests/integration/verify-finance.test.ts`; eksekusi `npm run db:verify-finance` menunggu PostgreSQL lokal).
- [x] Data yang sengaja dirusak terdeteksi (uji negatif).
- [x] Skrip tidak mengubah data.
- [x] Exit code mencerminkan hasil.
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
Skrip ini juga dipakai sebagai pemeriksaan berkala di production (phase-10/task-06).