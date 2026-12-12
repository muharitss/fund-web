# Task: Rekomendasi Program

## Metadata
- Phase: 5
- Dependensi: phase-5/task-01, phase-2/task-02
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menampilkan rekomendasi program aktif yang relevan di dashboard akun dengan aturan sederhana dan transparan.

## Ruang Lingkup
- Service rekomendasi berbasis aturan.
- Komponen carousel/daftar rekomendasi.

## Di Luar Ruang Lingkup
- Machine learning atau personalisasi lanjutan.

## Detail Spesifikasi
Aturan (berurutan, hasil maksimal 5 program unik):
1. Program `ACTIVE` pada kategori yang pernah didonasikan user (donasi `PAID`), belum pernah didonasikan.
2. Program `ACTIVE` mendesak (`endDate` terdekat).
3. Program `ACTIVE` terbaru atau unggulan sebagai pengisi.
- Tidak pernah menampilkan program non-publik, selesai, atau kedaluwarsa.
- Jika user belum punya riwayat, langsung pakai aturan 2 dan 3.
- Label alasan singkat opsional (mis. "Mendesak"), tanpa klaim yang tidak bisa dibuktikan.
- Empty state jika tidak ada program aktif.

## File yang Akan Dibuat/Diubah
- `src/features/programs/services/get-recommendations.ts`
- `src/components/account/recommended-programs.tsx`
- `tests/unit/recommendation-rules.test.ts`

## Acceptance Criteria
- [ ] Maksimal 5, tanpa duplikat.
- [ ] Program non-aktif tidak muncul.
- [ ] Bekerja untuk user tanpa riwayat.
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