# Task: Konfigurasi Nisab

## Metadata
- Phase: 4
- Dependensi: phase-1/task-06
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Menyimpan parameter perhitungan zakat di database dan menyediakan halaman admin untuk mengelolanya dengan riwayat perubahan.

## Ruang Lingkup
- Model `ZakatCalculationConfig`.
- Service baca konfigurasi aktif.
- Halaman admin `/admin/zakat/konfigurasi`.

## Di Luar Ruang Lingkup
- Kalkulator (task-01), transaksi (task-03).
- Pengambilan harga emas otomatis dari API pihak ketiga (di luar MVP).

## Detail Spesifikasi
**ZakatCalculationConfig**
- `id`, `isActive`, `effectiveFrom`, `goldPricePerGram Decimal`, `nisabGoldGrams Decimal`, `nisabIncomeMonthly Decimal` (turunan atau input), `nisabMaal Decimal`, `rateIncome Decimal`, `rateMaal Decimal`, `fitrahAmountPerPerson Decimal`, `fitrahRiceKgPerPerson Decimal?`, `hijriYear Int?`, `sourceNote String` (wajib: sumber rujukan, mis. nama lembaga/ketetapan), `createdById`, timestamps.
- Hanya satu konfigurasi aktif pada satu waktu; konfigurasi lama tidak dihapus (riwayat).

**Aturan**
- Admin mengisi nilai sendiri; sistem **tidak mengarang** nilai default. Field `sourceNote` wajib agar ada jejak rujukan.
- Validasi: semua angka > 0, tarif antara 0 dan 1.
- Mengaktifkan konfigurasi baru menonaktifkan yang lama dalam satu transaction.
- Perubahan tercatat di `AuditLog` (before/after).
- Transaksi zakat yang sudah dibuat menyimpan **snapshot** parameter yang dipakai (task-03), jadi perubahan konfigurasi tidak mengubah transaksi lama.
- Hanya `ADMIN` (guard server-side).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/zakat/services/{get-active-config.ts,save-config.ts}`
- `src/app/admin/zakat/konfigurasi/page.tsx`
- `src/lib/validations/zakat-config.ts`
- `tests/unit/zakat-config-validation.test.ts`, `tests/integration/zakat-config.test.ts`

## Acceptance Criteria
- [x] Admin bisa membuat dan mengaktifkan konfigurasi baru.
- [x] Hanya satu konfigurasi aktif.
- [x] `sourceNote` wajib.
- [x] Non-admin ditolak di server.
- [x] Perubahan tercatat di audit log.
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
Nilai nisab dan harga emas berubah dari waktu ke waktu; lembaga bertanggung jawab memperbarui dan memverifikasinya dengan sumber resmi.