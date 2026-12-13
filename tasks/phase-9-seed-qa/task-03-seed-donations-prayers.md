# Task: Seed Donations & Prayers

## Metadata
- Phase: 9
- Dependensi: phase-9/task-02, phase-3/task-05
- Estimasi: M
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Seed minimal 40 donasi dan 20 doa dengan variasi realistis, dibuat lewat jalur yang menjaga konsistensi ledger dan agregasi.

## Ruang Lingkup
- Donasi demo dengan berbagai status dan atribut.
- Doa demo dengan berbagai status moderasi.
- Entri `PaymentTransaction` dan ledger yang konsisten.

## Di Luar Ruang Lingkup
- Transaksi ke Midtrans (tidak boleh).

## Detail Spesifikasi
- Minimal 40 donasi: variasi login vs guest, anonim vs publik, nominal (Rp 10.000 sampai Rp 5 juta), program, waktu (sebaran 90 hari ke belakang dengan `createdAt/paidAt` konsisten), dan status (`PAID` mayoritas, juga `PENDING`, `FAILED`, `EXPIRED`, `CANCELLED`, sedikit `REFUNDED`).
- Semua `isDemo = true`; `orderId` berprefix `DEMO-` agar tidak berbenturan dengan order nyata dan jelas bukan transaksi Midtrans.
- **Jangan** memanggil Midtrans; `PaymentTransaction` demo memakai `provider = MIDTRANS` dengan `rawResponse` bertanda demo, atau enum `DEMO`/flag `isDemo` bila ditambahkan (catat pilihan).
- Untuk donasi `PAID`: buat ledger `DONATION_IN`; untuk `REFUNDED`: ledger `DONATION_IN` + `REFUND_OUT`. Dibuat lewat service/fungsi yang sama dengan pipeline webhook agar logika satu sumber; bila tidak memungkinkan, replikasi dengan test yang memverifikasi kesetaraan.
- Setelah seed: `Program.collectedAmount` dan `donorCount` dihitung ulang dari donasi `PAID` (fungsi `recalculate-program-total` dari phase-7/task-03). Hanya `PAID` menambah total.
- Beberapa donasi teratribusi fundraiser (atribusi tidak melebihi donasi `PAID` valid; self-referral dihindari).
- Minimal 20 doa: `APPROVED`, `PENDING`, `REJECTED`, anonim/publik; hanya doa dari donasi `PAID` yang boleh `APPROVED`.
- Teks doa umum dan sopan, tanpa data pribadi nyata.
- Idempotent lewat `orderId`/kunci deterministik.

## File yang Akan Dibuat/Diubah
- `prisma/seed/donations.ts`, `prisma/seed/prayers.ts`
- `tests/integration/seed-donations.test.ts`

## Acceptance Criteria
- [x] Minimal 40 donasi dan 20 doa dengan variasi yang diminta.
- [x] Total program sama dengan Σ donasi `PAID` (rekomputasi & verifier lulus; eksekusi DB langsung menunggu PostgreSQL lokal).
- [x] Doa `APPROVED` hanya dari donasi `PAID`.
- [x] Tidak ada panggilan jaringan ke Midtrans.
- [x] Seed idempotent.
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
Gunakan pembangkit acak ber-seed tetap agar data deterministik antar eksekusi.