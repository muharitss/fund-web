# Task: Citation Sumber KB & Action Chips Kontekstual pada AI Chat

## Metadata
- Phase: 15
- Dependensi: phase-8/task-02, phase-8/task-04
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Meningkatkan kejelasan jawaban AI Assistant dengan menampilkan **citation sumber resmi** dari `AIKnowledgeBase` / `AIFAQ` yang digunakan serta **tombol aksi cepat kontekstual** (*action chips*) menuju fitur terkait di aplikasi tanpa melanggar guardrails.

## Ruang Lingkup
- Pengembalian metadata `citations` (`id`, `title`, `category`, `sourceReference?`, `sourceUrl?`) dan `suggestedActions` aman (hanya whitelist rute internal aplikasi seperti `/zakat`, `/program?category=wakaf`, `/transparansi`, `/donasi/lacak`) dari `handleChatRequest`.
- Tampilan badge sumber rujukan dan tombol navigasi cepat di `ChatMessage` (`src/components/ai/chat-message.tsx`).

## Di Luar Ruang Lingkup
- AI mengeksekusi donasi, menghitung nisab di luar parameter resmi, atau membuka URL eksternal sewenang-wenang dari output LLM.

## Detail Spesifikasi
**Keamanan Output**
- Daftar `citations` dan `suggestedActions` dibangun secara deterministik di server dari hasil `retrieveContext` dan intent kategori tervalidasi — **bukan** mengekstrak URL mentah dari teks output LLM.
- `sourceUrl` pada `AIKnowledgeBase` divalidasi hanya protokol `https://` aman sebelum dirender sebagai tautan rujukan.
- Tombol aksi cepat di chat sheet bersifat navigasi aman (menutup/meminimalkan sheet dan mengarahkan user ke halaman terkait seperti Kalkulator Zakat `/zakat` atau daftar Program `/program`).

## File yang Akan Dibuat/Diubah
- `src/features/ai-assistant/services/retrieve-context.ts`
- `src/features/ai-assistant/services/handle-chat-request.ts`
- `src/components/ai/chat-message.tsx`
- `src/components/ai/chat-sheet.tsx`
- `src/hooks/use-ai-chat.ts`
- `tests/unit/ai-citations-actions.test.ts`

## Acceptance Criteria
- [x] Jawaban AI menampilkan sumber KB `PUBLISHED` yang mendasarinya.
- [x] Tidak ada URL sembarangan dari LLM yang dirender menjadi link aktif.
- [x] Action chips berfungsi lancar di tampilan mobile `max-w-[430px]`.
- [x] Lint, typecheck, test terkait lulus.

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
Pastikan perubahan schema response `/api/ai/chat` tetap backward-compatible dengan UI dan test AI yang sudah ada di `tests/integration/`.
