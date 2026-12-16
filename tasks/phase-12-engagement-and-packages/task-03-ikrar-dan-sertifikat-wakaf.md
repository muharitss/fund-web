# Task: Ikrar & Sertifikat Wakaf Digital

## Metadata
- Phase: 12
- Dependensi: phase-3/task-01, phase-11/task-03
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menambahkan alur **Ikrar / Niat Wakaf** pada proses checkout program berkategori `WAKAF` (dan opsional `AL_QURAN`) serta menerbitkan **Sertifikat Wakaf Digital** untuk transaksi wakaf berstatus `PAID`.

## Ruang Lingkup
- Kolom/snapshot ikrar wakaf pada `Donation` (`wakafPledgeText?`, `wakafAcceptedAt?`).
- Langkah konfirmasi ikrar wakaf pada `DonationForm` saat `program.category.type === "WAKAF"`.
- Template sertifikat wakaf digital PDF & tampilan khusus di status/riwayat transaksi.

## Di Luar Ruang Lingkup
- Pendaftaran Akta Ikrar Wakaf (AIW) legal ke KUA/BWI secara daring (sertifikat bersifat bukti wakaf tunai/kontribusi digital lembaga).

## Detail Spesifikasi
**Alur Checkout Wakaf**
- Saat `program.category.type === ProgramCategoryType.WAKAF`, di langkah konfirmasi form donasi tampilkan kotak **Ikrar Niat Wakaf** yang jelas (menyebut nama wakif atau `onBehalfOf`, nominal wakaf, dan tujuan program).
- User mencentang persetujuan ikrar sebelum tombol bayar aktif; timestamp dan teks ikrar disimpan secara immutable di `Donation`.
- Setelah transaksi `PAID`, halaman status & riwayat menyediakan tombol **"Unduh Sertifikat Wakaf"** (menggunakan generator PDF terstandar dengan keterangan jelas status sertifikat kontribusi wakaf digital lembaga).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/validations/donation.ts`
- `src/components/donation/donation-form.tsx`
- `src/features/donations/services/create-donation.ts`
- `src/features/receipts/services/render-receipt-pdf.ts`
- `tests/unit/wakaf-pledge-validation.test.ts`
- `tests/integration/wakaf-checkout.test.ts`

## Acceptance Criteria
- [ ] Program kategori `WAKAF` mewajibkan persetujuan ikrar wakaf sebelum pembuatan order.
- [ ] Program kategori selain `WAKAF` tidak terganggu alurnya.
- [ ] Sertifikat Wakaf Digital hanya dapat diunduh jika status transaksi `PAID`.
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
Pastikan redaksi sertifikat tidak mengklaim sebagai Akta Ikrar Wakaf resmi KUA/negara bila lembaga belum terintegrasi atau tidak memilikinya.
