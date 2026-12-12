# Task: Seed AI Knowledge

## Metadata
- Phase: 9
- Dependensi: phase-7/task-09
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Seed minimal 15 FAQ/knowledge yang relevan agar AI Assistant dapat diuji, dengan aturan ketat untuk konten keagamaan.

## Ruang Lingkup
- 15+ entri `AIFAQ`/`AIKnowledgeBase`.

## Di Luar Ruang Lingkup
- Konten fatwa atau hukum rinci.

## Detail Spesifikasi
- Prioritas pada topik yang **bisa dijawab dari sistem sendiri** dan berstatus `PUBLISHED`: cara berdonasi tanpa login, metode pembayaran via Midtrans, arti status transaksi, mengapa donasi masih "menunggu", cara melihat riwayat, cara memakai kalkulator zakat, perbedaan donasi dan zakat di aplikasi, alur verifikasi program, cara mengajukan jadi organizer atau fundraiser, arti anonim dan moderasi doa, cara menghubungi admin, bagaimana laporan penyaluran dipublikasikan.
- Topik keagamaan (definisi zakat, sedekah, wakaf, syarat umum): hanya boleh `PUBLISHED` jika `sourceReference` terisi dengan sumber yang benar-benar dapat diverifikasi. **Jangan mengarang dalil, hadis, ayat, atau nisab.** Jika sumber belum tersedia, simpan sebagai `DRAFT` (tidak dipakai AI) dengan catatan "Perlu verifikasi sumber oleh lembaga".
- Minimal 15 entri total; minimal 10 `PUBLISHED` bertopik aplikasi/pembayaran/lembaga; sisanya boleh `DRAFT`.
- Semua `isDemo = true` untuk konten yang bukan kebijakan resmi lembaga.
- Idempotent berdasarkan pertanyaan/judul.

## File yang Akan Dibuat/Diubah
- `prisma/seed/ai-knowledge.ts`
- `tests/integration/seed-ai-knowledge.test.ts` (entri keagamaan tanpa sumber tidak berstatus PUBLISHED)

## Acceptance Criteria
- [ ] Minimal 15 entri; minimal 10 `PUBLISHED` bertopik aplikasi.
- [ ] Tidak ada entri keagamaan `PUBLISHED` tanpa sumber.
- [ ] Tidak ada dalil/nisab/fatwa karangan.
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
Lembaga perlu meninjau seluruh entri sebelum production.