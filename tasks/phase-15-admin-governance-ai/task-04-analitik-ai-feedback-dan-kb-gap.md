# Task: Feedback Jawaban AI & Analitik Kesenjangan Knowledge Base

## Metadata
- Phase: 15
- Dependensi: phase-7/task-09, phase-8/task-04
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menambahkan tombol feedback (👍 / 👎) pada respons AI Assistant serta pencatatan **kesenjangan knowledge base** (tanpa PII) agar admin dapat mengetahui pertanyaan apa yang sering belum terjawab dan memperkaya `AIKnowledgeBase` / `AIFAQ`.

## Ruang Lingkup
- Model `AIChatFeedbackLog` (menyimpan `messageId`, `topicCategory?`, `kbHitCount`, `wasOutOfScope`, `isHelpful?`, `sanitizedQuerySnippet?` tanpa PII, `createdAt`).
- Tombol 👍 / 👎 pada `src/components/ai/chat-message.tsx` + endpoint `/api/ai/feedback`.
- Panel **"Pertanyaan Belum Terjawab & Feedback"** di `/admin/knowledge-base`.

## Di Luar Ruang Lingkup
- Menyimpan identitas pribadi user atau riwayat percakapan penuh bernilai PII untuk pelatihan model eksternal.
- AI mengubah atau menerbitkan konten knowledge base secara otomatis tanpa persetujuan admin.

## Detail Spesifikasi
**Privasi & Guardrails**
- Sebelum menyimpan `sanitizedQuerySnippet` untuk analitik KB gap (khusus saat `kbHitCount === 0` atau feedback 👎), jalankan fungsi redaksi PII (hapus pola email, nomor telepon, nominal rekening) dan batasi panjang maks 160 karakter.
- Endpoint `/api/ai/feedback` dilindungi rate limit dan hanya menerima feedback untuk `messageId` valid milik sesi/request terkait (atau token message).
- Di `/admin/knowledge-base`, tampilkan ringkasan rasio helpfulness (%) dan daftar topik yang paling sering gagal ditemukan di KB (`kbHitCount === 0`), disertai tombol cepat *"Buat Artikel KB dari Topik Ini"*.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/ai-assistant/services/log-kb-gap.ts`
- `src/features/ai-assistant/services/handle-chat-request.ts`
- `src/app/api/ai/feedback/route.ts`
- `src/components/ai/chat-message.tsx`
- `src/app/admin/knowledge-base/page.tsx`
- `tests/unit/ai-pii-redaction.test.ts`
- `tests/integration/ai-feedback-analytics.test.ts`

## Acceptance Criteria
- [ ] Email/nomor HP dalam query otomatis teredaksi sebelum disimpan ke analitik KB gap.
- [ ] Feedback 👍/👎 tidak bisa di-spam tanpa rate limit.
- [ ] Admin dapat melihat daftar kesenjangan KB di `/admin/knowledge-base`.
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
Fitur ini mendukung KPI `prd.md`: *persentase pertanyaan AI yang terjawab dari knowledge base*.
