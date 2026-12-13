# Task: Knowledge Base Retrieval

## Metadata
- Phase: 8
- Dependensi: phase-7/task-09, phase-8/task-01
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Mengambil potongan knowledge base yang relevan untuk setiap pertanyaan sebagai satu-satunya konteks jawaban AI.

## Ruang Lingkup
- Service retrieval atas `AIKnowledgeBase` dan `AIFAQ` berstatus `PUBLISHED`.
- Perankingan sederhana dan batas konteks.
- Deteksi "tidak ada jawaban di knowledge base".

## Di Luar Ruang Lingkup
- Vector database atau embedding (di luar MVP; boleh dicatat sebagai pengembangan lanjutan).

## Detail Spesifikasi
- Pendekatan MVP: pencarian teks PostgreSQL (`to_tsvector`/`plainto_tsquery` dengan konfigurasi `simple` atau `indonesian` bila tersedia) atau `contains` + skor kata kunci. Pilih satu dan catat alasannya.
- Normalisasi query: lowercase, buang tanda baca, hilangkan stop word umum.
- Hasil: maksimal 5 entri, total konteks ≤ ~3.000 karakter; setiap entri membawa `id`, judul, isi, `sourceReference`.
- Ambang relevansi: jika skor tertinggi di bawah ambang, kembalikan `NO_CONTEXT`. Alur chat lalu menjawab "belum ada informasi" (task-03), bukan menebak.
- Hanya `PUBLISHED`; `DRAFT`, `ARCHIVED`, dan entri demo yang belum diverifikasi tidak ikut (entri `isDemo` hanya boleh dipakai di non-production jika diputuskan, catat).
- Ambil juga nilai konfigurasi zakat aktif sebagai konteks terstruktur bila pertanyaan menyangkut nisab/tarif, dengan label sumbernya (`sourceNote`), agar AI tidak mengarang angka.
- Tidak pernah memuat data pribadi user atau transaksi ke konteks.

## File yang Akan Dibuat/Diubah
- `src/features/ai-assistant/services/retrieve-context.ts`
- `src/features/ai-assistant/services/normalize-query.ts`
- `prisma/migrations/*` (index teks bila dipakai)
- `tests/unit/normalize-query.test.ts`, `tests/integration/retrieve-context.test.ts` (draft tidak ikut, batas konteks, NO_CONTEXT)

## Acceptance Criteria
- [x] Hanya entri `PUBLISHED` yang terambil.
- [x] Batas jumlah dan panjang konteks dipatuhi.
- [x] Pertanyaan tanpa kecocokan menghasilkan `NO_CONTEXT`.
- [x] Tidak ada data pribadi dalam konteks.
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
Kualitas retrieval bergantung pada isi knowledge base; seed (phase-9/task-07) menyediakan data awal.