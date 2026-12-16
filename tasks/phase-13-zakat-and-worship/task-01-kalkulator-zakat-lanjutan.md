# Task: Ekspansi Kalkulator Zakat Lanjutan

## Metadata
- Phase: 13
- Dependensi: phase-4/task-01, phase-4/task-02, phase-4/task-03
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Memperluas modul `/zakat` agar mendukung ragam zakat harta yang umum ditunaikan masyarakat Muslim Indonesia: **Zakat Emas & Perak**, **Zakat Perdagangan/Usaha**, **Zakat Investasi/Saham Syariah**, dan **Zakat Pertanian**, tetap berbasis parameter `ZakatCalculationConfig` yang ditetapkan admin.

## Ruang Lingkup
- Perluasan enum `ZakatType` (`GOLD_SILVER`, `TRADE`, `INVESTMENT`, `AGRICULTURE`).
- Perluasan `ZakatCalculationConfig` untuk parameter nisab perak, harga gabah/beras pertanian (atau tarif 5%/10%), dan catatan sumber.
- Fungsi kalkulator murni dengan `Decimal` di `src/features/zakat/calculators/`.
- UI tab/selector kalkulator di `/zakat` yang tetap ringkas dan nyaman pada lebar `max-w-[430px]`.

## Di Luar Ruang Lingkup
- AI Assistant menghitung/menetapkan nisab otomatis (tetap dilarang).
- Integrasi API harga emas real-time tanpa persetujuan admin.

## Detail Spesifikasi
**Rumus & Aturan (Semua pakai `decimal-math.ts`, tanpa float)**
- **Emas & Perak:** Hitung berat bersih (gram) - perhiasan pemakaian wajar (opsional input), bandingkan terhadap nisab emas (85g) / perak (595g) dari `ZakatCalculationConfig`, tarif 2,5%.
- **Perdagangan:** `(aset lancar/modal berputar + kas usaha + piutang lancar - hutang usaha jatuh tempo)`. Wajib capai nisab maal (`nisabMaal`), tarif 2,5%.
- **Investasi/Saham:** Nilai portofolio syariah saat haul atau dividen/keuntungan bersih sesuai opsi mode; wajib capai `nisabMaal`, tarif 2,5%.
- **Pertanian:** Hasil panen bersih (kg/nilai rupiah); tarif `10%` (pengairan alami/hujan) atau `5%` (irigasi berbiaya), bandingkan terhadap nisab pertanian (653 kg gabah / ~520 kg beras dari config admin).
- Setiap transaksi menyimpan `calculationSnapshot` JSON lengkap + `configId`.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/config/zakat.ts`
- `src/lib/validations/zakat.ts`
- `src/lib/validations/zakat-config.ts`
- `src/features/zakat/calculators/*`
- `src/components/zakat/*`
- `src/app/admin/zakat/konfigurasi/page.tsx`
- `tests/unit/zakat-advanced-calculators.test.ts`

## Acceptance Criteria
- [ ] Seluruh perhitungan memakai aritmetika desimal presisi dan cocok dengan unit test.
- [ ] Nominal pembayaran zakat tetap dihitung ulang di server dari input & `config` aktif.
- [ ] Zakat tetap terpisah dari model `Donation` dan dicatat ke `FundType.ZAKAT`.
- [ ] Tampilan mobile `/zakat` tetap rapi tanpa horizontal overflow.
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
Tambahkan opsi *scrollable pill selector* pada tab jenis zakat di mobile agar 7 jenis zakat tetap rapi dan minimal target sentuh 44px.
