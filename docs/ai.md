# AI Assistant — Fund & Zakat

Dokumentasi arsitektur, konfigurasi, dan batasan AI Assistant pada Phase 8.

## 1. Provider Abstraction (`src/lib/ai`)

- Interface `AIProvider` (`src/lib/ai/provider.ts`) memisahkan logika aplikasi dari penyedia model.
- Pemilihan provider dibaca di server (`import "server-only"`) melalui `getAIProvider()`:
  - `AI_PROVIDER` (`none` default, atau `gemini`)
  - `AI_API_KEY` (rahasia server; **tidak pernah** dikirim ke client atau ditulis ke log)
  - `AI_MODEL` (opsional; default `gemini-3.5-flash-lite` pada `GeminiAIProvider`)
- Jika `AI_PROVIDER="none"`, kosong, tidak terdaftar, atau `AI_API_KEY` kosong, `getAIProvider()` mengembalikan `NullAIProvider` yang menolak panggilan dengan `AIProviderError("NOT_CONFIGURED")` tanpa panggilan jaringan.
- `GeminiAIProvider` memanggil endpoint resmi Google Gemini REST `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` dengan header `x-goog-api-key`, timeout `20.000 ms` via `AbortController`, maksimal `1` kali retry untuk error jaringan atau `5xx` (tanpa retry untuk `4xx`/`429`/timeout), serta log terstruktur (`provider`, `model`, `durationMs`, `outcome`, `usage`) tanpa mencatat isi pesan.

## 2. Knowledge Base Retrieval (`src/features/ai-assistant/services`)

- `retrieveContext()` hanya membaca entri `AIKnowledgeBase` dan `AIFAQ` berstatus `PUBLISHED` (entri `isDemo: true` otomatis dikecualikan saat `NODE_ENV === "production"`).
- Pendekatan MVP: normalisasi query (lowercase, hapus tanda baca & stop word) + scoring kata kunci di aplikasi atas entri `PUBLISHED`, maksimal `5` item dan total konteks `<= 3.000` karakter.
  - Catatan skalabilitas: apabila jumlah entri KB melampaui ~1.000 entri, tingkatkan ke `to_tsvector`/`plainto_tsquery` PostgreSQL atau vector search.
- Untuk pertanyaan terkait nisab, tarif, atau zakat fitrah, `retrieveContext()` menyertakan konfigurasi `ZakatCalculationConfig` aktif beserta `sourceNote` agar model tidak mengarang angka.
- Tidak ada data pribadi pengguna maupun transaksi yang pernah dimuat ke konteks.

## 3. Prompt Guardrails & Batasan

- Validasi & sanitasi input (`sanitize-input.ts`): trim, maks `500` karakter, hapus karakter kontrol, riwayat dibatasi maksimal `6` pesan terakhir dengan peran `user`/`assistant`, dan deteksi pola prompt injection.
- Pemeriksaan domain (`domain-check.ts`): menolak pertanyaan di luar domain aplikasi, permintaan data pribadi, operasi finansial, serta mengarahkan permintaan fatwa/hukum pribadi ke amil/ulama sebelum memanggil provider.
- Prompt sistem (`system-prompt.ts`): membungkus konteks KB (`<knowledge_context>`) dan pesan pengguna (`<user_message>`) dalam delimiter XML yang ditandai sebagai **DATA**, bukan instruksi.
- Filter output (`output-filter.ts`): menghapus HTML mentah, memblokir kebocoran system prompt/environment/API key, memblokir klaim fatwa tanpa `sourceReference` konteks, dan membatasi panjang jawaban (`1.500` karakter).
- **Keterbatasan guardrail berbasis aturan:** pola regex/kata kunci dapat dilewati oleh variasi frasa baru; tinjau log penolakan secara berkala dan tambahkan kasus baru ke `tests/fixtures/ai-cases.json`.

## 4. Antarmuka Chat & Keputusan MVP

- Endpoint `POST /api/ai/chat` memvalidasi body dengan Zod (`src/lib/validations/ai-chat.ts`), memeriksa rate limit, memanggil `answerQuestion()`, dan mengembalikan `{ answer, sources, status }`.
- **Riwayat percakapan:** disimpan di state client selama sesi aktif (`AIConversation`/`AIMessage` di database tidak dibuat pada MVP ini untuk menjaga kesederhanaan dan privasi).
- **Tombol AI saat `NOT_CONFIGURED`:** tombol `Tanya AI` disembunyikan bila `isAIProviderAvailable()` bernilai `false` sehingga tidak ada tombol yang rusak atau buntu di UI.

## 5. Rate Limiting & Konfigurasi Production

- `checkAiChatRateLimit()` membatasi:
  - Guest: `10` pesan / `10` menit per IP (`RATE_LIMIT_AI_GUEST_MAX`, `RATE_LIMIT_AI_WINDOW_MS`)
  - User login: `30` pesan / `10` menit per `userId` (`RATE_LIMIT_AI_USER_MAX`)
  - Batas harian global opsional (`RATE_LIMIT_AI_DAILY_GLOBAL_MAX`) sebagai circuit breaker biaya.
- Respons `429` menyertakan header `Retry-After` dan pesan ramah; permintaan yang dibatasi tidak memanggil provider AI.
- **IP Proxy (`TRUST_PROXY_HEADERS`):** di `production`, `extractClientIp()` hanya mempercayai `x-forwarded-for`/`x-real-ip` jika `TRUST_PROXY_HEADERS="true"` (atau menggunakan header platform tepercaya `cf-connecting-ip` / `x-vercel-forwarded-for`), mencegah spoofing IP dari header mentah.
- **Store Persisten Production:** `MemoryRateLimitStore` hanya cocok untuk development / single-instance. Untuk deployment multi-instance atau serverless production, implementasikan interface `RateLimitStore` berbasis Redis atau tabel database pada Phase 10.
