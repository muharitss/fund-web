# Task: Kalkulator Zakat

## Metadata
- Phase: 4
- Dependensi: phase-4/task-02, phase-1/task-04
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Halaman `/zakat` berisi kalkulator zakat penghasilan, zakat maal, dan zakat fitrah. Logika hitung murni (pure function) dan nilai acuan berasal dari konfigurasi admin.

## Ruang Lingkup
- Fungsi hitung di `src/features/zakat/calculators`.
- UI tab: Penghasilan, Maal, Fitrah.
- Hasil: status wajib/belum wajib, nominal zakat, penjelasan singkat cara hitung.
- Tombol "Tunaikan Zakat" membawa nominal hasil ke alur pembayaran (task-04).

## Di Luar Ruang Lingkup
- Penyimpanan konfigurasi (task-02), transaksi (task-03), pembayaran (task-04).

## Detail Spesifikasi
**Prinsip**: nilai nisab, harga emas, tarif, dan nilai fitrah **tidak ditulis hardcode** di kode. Semua dibaca dari `ZakatCalculationConfig` (task-02). Jangan mengarang nilai; jika konfigurasi belum ada, kalkulator menampilkan "Konfigurasi belum tersedia" dan tombol bayar dinonaktifkan.

**Zakat penghasilan**
- Input: penghasilan per bulan, penghasilan lain per bulan (opsional), cicilan/utang jatuh tempo (opsional, sesuai opsi konfigurasi).
- Hitung: `netto = penghasilan + lainnya − pengurang`. Bandingkan dengan nisab per bulan dari config. Jika ≥ nisab: `zakat = netto × tarif`.
- Opsi tampilan "per bulan" dan "per tahun" mengikuti konfigurasi.

**Zakat maal**
- Input: tabungan/deposito, emas/perak (nilai rupiah), investasi, piutang lancar, aset usaha, utang jatuh tempo.
- Hitung: `netto = total harta − utang`. Jika `netto ≥ nisab maal` dan pengguna mengonfirmasi harta telah dimiliki satu tahun (haul), maka `zakat = netto × tarif`.
- Pertanyaan haul ditampilkan sebagai checkbox konfirmasi; jika tidak dicentang, hasil = belum wajib (dengan penjelasan).

**Zakat fitrah**
- Input: jumlah jiwa, jenis (beras atau uang) mengikuti opsi konfigurasi.
- Hitung: `jiwa × nilai fitrah per jiwa` (dari config, per tahun hijriah yang aktif).

**Aturan teknis**
- Perhitungan memakai integer rupiah atau `Decimal` (jangan Float); pembulatan ke atas ke rupiah penuh, aturan didokumentasikan di kode.
- Input angka dengan format ribuan, validasi non-negatif dan batas wajar.
- Hasil dihitung di client untuk kecepatan, **dihitung ulang di server** saat membuat transaksi (task-03); nominal dari client tidak dipercaya.
- Teks edukatif ringkas; sertakan catatan "Hasil adalah estimasi. Konsultasikan dengan lembaga/amil untuk kasus khusus." Jangan menyatakan fatwa.

## File yang Akan Dibuat/Diubah
- `src/features/zakat/calculators/{income.ts,maal.ts,fitrah.ts,index.ts}`
- `src/lib/validations/zakat.ts`
- `src/app/(public)/zakat/page.tsx`
- `src/components/zakat/*`
- `tests/unit/zakat-income.test.ts`, `zakat-maal.test.ts`, `zakat-fitrah.test.ts`

## Acceptance Criteria
- [x] Tiga kalkulator berfungsi dan memakai nilai dari konfigurasi.
- [x] Tidak ada nilai nisab/tarif hardcode di kode.
- [x] Kasus batas teruji (tepat di nisab, di bawah, di atas, nol, negatif, haul tidak dicentang).
- [x] Konfigurasi kosong menampilkan state yang jelas dan menonaktifkan pembayaran.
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
Nilai awal di seed (phase-9/task-04) harus ditandai sebagai contoh dan diverifikasi lembaga dengan sumber resmi sebelum production.