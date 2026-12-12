# Task: AI Knowledge Base

## Metadata
- Phase: 7
- Dependensi: phase-7/task-01
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Admin mengelola knowledge base dan FAQ yang menjadi satu-satunya sumber jawaban AI Assistant.

## Ruang Lingkup
- Model `AIKnowledgeBase` dan `AIFAQ`.
- Halaman `/admin/knowledge-base` (daftar, buat, ubah, terbitkan, arsipkan).
- Validasi kelengkapan sumber untuk konten keagamaan.

## Di Luar Ruang Lingkup
- Retrieval dan pemanggilan AI (phase-8).
- Unggah dokumen besar/PDF untuk di-index (di luar MVP).

## Detail Spesifikasi
**AIKnowledgeBase** (artikel pengetahuan): `id`, `title`, `content`, `category` (`ZAKAT | SEDEKAH | WAKAF | QURAN | DONASI | APLIKASI | LEMBAGA | PEMBAYARAN | LAINNYA`), `sourceReference` (teks rujukan), `sourceUrl?`, `status` (`DRAFT | PUBLISHED | ARCHIVED`), `isDemo`, `createdById`, `updatedAt`, timestamps.

**AIFAQ**: `id`, `question`, `answer`, `category`, `sourceReference?`, `status`, `sortOrder`, `isDemo`, timestamps.

**Aturan**
- Hanya entri `PUBLISHED` yang dipakai AI (dijaga di phase-8/task-02).
- Kategori `ZAKAT`, `SEDEKAH`, `WAKAF`, `QURAN` **wajib** mengisi `sourceReference` sebelum bisa `PUBLISHED`; tanpa sumber tetap `DRAFT`. Sistem tidak mengarang dalil atau fatwa; validasi hanya memeriksa keberadaan rujukan, verifikasi isi tetap tanggung jawab admin/lembaga (tampilkan pengingat di form).
- Nilai nisab dan tarif zakat dalam knowledge base harus merujuk ke konfigurasi zakat atau menyebut sumber; tampilkan peringatan jika admin mengetik angka nisab manual.
- Pembuatan, perubahan, publikasi, dan pengarsipan tercatat di audit log.
- Pencarian dan filter kategori/status di daftar admin.
- Konten dibatasi panjang (judul ≤ 150, isi ≤ 5.000 karakter) agar muat di konteks AI.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/app/admin/knowledge-base/page.tsx`, `.../baru/page.tsx`, `.../[id]/page.tsx`
- `src/features/ai-assistant/services/knowledge/{create.ts,update.ts,publish.ts,archive.ts}`
- `src/lib/validations/ai-knowledge.ts`
- `tests/integration/ai-knowledge-admin.test.ts` (publish tanpa sumber ditolak untuk kategori keagamaan)

## Acceptance Criteria
- [ ] Entri keagamaan tanpa sumber tidak bisa dipublikasikan.
- [ ] Hanya `PUBLISHED` ditandai siap dipakai AI.
- [ ] Perubahan tercatat di audit log.
- [ ] Non-admin ditolak.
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
Isi knowledge base keagamaan sebaiknya direview oleh pihak yang berkompeten di lembaga sebelum dipublikasikan.