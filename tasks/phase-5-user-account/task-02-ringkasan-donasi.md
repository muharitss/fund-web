# Task: Ringkasan Donasi

## Metadata
- Phase: 5
- Dependensi: phase-5/task-01
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Kartu ringkasan donasi di `/akun` dengan fitur sembunyikan/tampilkan nominal dan statistik yang akurat.

## Ruang Lingkup
- Service agregasi donasi user.
- Kartu dengan tombol show/hide.

## Di Luar Ruang Lingkup
- Grafik lanjutan.

## Detail Spesifikasi
- Total donasi = jumlah `amount` donasi `PAID` milik user (dihitung dengan agregasi DB, bukan dari cache program).
- Zakat ditampilkan **terpisah** (total zakat `PAID`), tidak dijumlahkan ke total donasi.
- Statistik: jumlah donasi berhasil, jumlah program berbeda, donasi terakhir.
- Show/hide: nominal ditutup `••••••` secara default sesuai preferensi; pilihan disimpan di `localStorage` (hanya preferensi UI, bukan data sensitif). Default: tampil atau tersembunyi sesuai keputusan di laporan.
- Format Rupiah dengan `formatRupiah`.
- Nilai nol ditangani (tampil "Rp 0", bukan error).
- Hasil di-cache singkat atau dihitung per request; tidak boleh basi setelah webhook `PAID` (revalidate/tag).

## File yang Akan Dibuat/Diubah
- `src/features/donations/services/get-user-summary.ts`
- `src/components/account/donation-summary-card.tsx`
- `tests/integration/user-summary.test.ts` (hanya `PAID`, zakat terpisah, user lain tidak terhitung)

## Acceptance Criteria
- [ ] Hanya transaksi `PAID` milik user yang dihitung.
- [ ] Zakat tidak tercampur.
- [ ] Show/hide berfungsi dan aksesibel (`aria-pressed`, label).
- [ ] Nilai nol tidak merusak tampilan.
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
Gunakan agregasi Prisma (`aggregate/groupBy`) dengan `Decimal`.