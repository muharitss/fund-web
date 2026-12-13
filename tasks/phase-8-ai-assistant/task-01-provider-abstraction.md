# Task: Provider Abstraction

## Metadata
- Phase: 8
- Dependensi: phase-1/task-03
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Lapisan abstraksi penyedia model AI di server sehingga provider bisa diganti tanpa mengubah logika aplikasi, dengan fallback jika belum dikonfigurasi.

## Ruang Lingkup
- Interface `AIProvider` dan registry provider.
- Satu implementasi nyata (pilih provider yang kredensialnya tersedia; catat pilihan di laporan).
- `NullAIProvider` untuk kondisi belum dikonfigurasi.
- Timeout, retry terbatas, dan penanganan error.

## Di Luar Ruang Lingkup
- Retrieval, guardrails, UI (task-02 sampai 04).

## Detail Spesifikasi
- Interface (`src/lib/ai/provider.ts`):
  - `generate({ systemPrompt, messages, maxOutputTokens, temperature, signal }) → { text, usage?, finishReason }`
- Pemilihan provider dari `AI_PROVIDER` (`none` default). Jika `AI_API_KEY` kosong atau provider `none`, gunakan `NullAIProvider` yang mengembalikan status `NOT_CONFIGURED` (bukan teks jawaban palsu).
- API key hanya dibaca di server (`import "server-only"`); tidak pernah dikirim ke client atau ditulis ke log.
- Timeout (mis. 20 detik) dengan `AbortController`; retry maksimal 1 kali untuk error jaringan/5xx, tidak untuk 4xx.
- Error provider dipetakan ke kode internal (`PROVIDER_TIMEOUT`, `PROVIDER_ERROR`, `RATE_LIMITED`, `NOT_CONFIGURED`) tanpa membocorkan pesan mentah ke user.
- Logging terstruktur: durasi, provider, model, jumlah token jika tersedia; **bukan** isi percakapan penuh.
- Periksa dokumentasi resmi provider terpilih untuk nama model dan parameter terkini; jangan menulis nama model dari ingatan tanpa memeriksa.

## File yang Akan Dibuat/Diubah
- `src/lib/ai/{provider.ts,null-provider.ts,index.ts,errors.ts}`
- `src/lib/ai/providers/<nama-provider>.ts`
- `docs/ai.md`
- `tests/unit/ai-provider-selection.test.ts`, `tests/unit/ai-null-provider.test.ts`

## Acceptance Criteria
- [x] Tanpa kredensial, provider `NOT_CONFIGURED` dan tidak ada panggilan jaringan.
- [x] API key tidak muncul di bundle client maupun log.
- [x] Timeout dan retry terbatas teruji dengan provider tiruan.
- [x] Provider dapat diganti dengan mengubah konfigurasi saja.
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
Kredensial: `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`. Jangan klaim integrasi berhasil tanpa uji nyata dengan kunci asli.