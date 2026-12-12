# Task: Riwayat (Penyempurnaan)

## Metadata
- Phase: 5
- Dependensi: phase-3/task-07, phase-4/task-05
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menyempurnakan tampilan riwayat di akun: tab terpadu, pencarian, dan potongan riwayat di dashboard.

## Ruang Lingkup
- Komponen riwayat singkat untuk `/akun` (maks 3 item gabungan donasi dan zakat, urut terbaru).
- Pencarian sederhana di `/akun/riwayat` (nama program atau order ID).
- Rapikan state kosong, error, dan loading.

## Di Luar Ruang Lingkup
- Ekspor PDF/CSV (di luar MVP).

## Detail Spesifikasi
- Query gabungan dilakukan di service (dua query + merge terurut), bukan di komponen.
- Pencarian minimal 2 karakter, tervalidasi, tetap dibatasi `userId`.
- Item tipe zakat diberi badge jelas "Zakat".
- Pagination tidak berubah dari task sebelumnya.

## File yang Akan Dibuat/Diubah
- `src/features/account/services/get-recent-activity.ts`
- `src/components/account/recent-activity.tsx`
- `src/app/(user)/akun/riwayat/page.tsx`
- `tests/integration/recent-activity.test.ts`

## Acceptance Criteria
- [ ] Gabungan donasi dan zakat urut benar.
- [ ] Pencarian tidak menampilkan data user lain.
- [ ] Empty/error/loading state lengkap.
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
Tidak ada.