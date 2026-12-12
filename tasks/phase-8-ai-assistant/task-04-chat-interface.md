# Task: Chat Interface

## Metadata
- Phase: 8
- Dependensi: phase-8/task-03, phase-5/task-01
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Antarmuka chat mobile untuk AI Assistant, terbuka dari tombol melayang, dengan endpoint server yang aman.

## Ruang Lingkup
- Endpoint `POST /api/ai/chat`.
- Komponen chat berupa bottom sheet penuh di dalam container 430px.
- Aktivasi tombol AI di `/akun` dan halaman publik.
- Penyimpanan percakapan opsional (`AIConversation`, `AIMessage`).

## Di Luar Ruang Lingkup
- Streaming kompleks (boleh non-streaming di MVP).
- Suara, unggah berkas.

## Detail Spesifikasi
- Endpoint: validasi body (Zod), panggil `answerQuestion`, kembalikan `{ answer, sources, status }`. Tidak mengembalikan detail error internal.
- UI: header "Asisten Fund & Zakat", daftar pesan, kotak input (maks 500 karakter + penghitung), tombol kirim (nonaktif saat memuat), indikator mengetik/loading, pesan error ramah, tombol coba lagi.
- Pesan sambutan + 3–4 saran pertanyaan (chip) yang diambil dari FAQ `PUBLISHED`; tidak tampil jika FAQ kosong.
- Sumber ditampilkan ringkas di bawah jawaban jika ada.
- Disclaimer tetap: "Jawaban bersifat informasi umum. Untuk kasus khusus, hubungi amil/ulama."
- Teks jawaban dirender sebagai teks (escape HTML) atau markdown terbatas yang disanitasi.
- Riwayat chat disimpan di state client untuk sesi; penyimpanan server (`AIConversation`) opsional dan hanya untuk user login dengan kebijakan retensi tercatat; jangan menyimpan data sensitif. Jika tidak dibangun di MVP, catat keputusannya.
- Tombol AI hanya tampil jika asisten tersedia (dikonfigurasi); jika `NOT_CONFIGURED`, tampilkan tombol dengan sheet yang menjelaskan ketidaktersediaan **atau** sembunyikan; pilih satu dan catat. Jangan tampilkan tombol yang tidak berfungsi.
- Aksesibel: fokus ke input saat dibuka, Escape menutup, `aria-live` untuk jawaban baru.
- Tidak mengganggu bottom nav (sheet menutupi dan menyingkirkannya saat terbuka).

## File yang Akan Dibuat/Diubah
- `src/app/api/ai/chat/route.ts`
- `src/components/ai/{chat-sheet.tsx,chat-message.tsx,chat-input.tsx,ai-fab.tsx}`
- `src/hooks/use-ai-chat.ts`
- `prisma/schema.prisma` + migrasi (jika `AIConversation/AIMessage` dibuat)
- `tests/integration/ai-chat-endpoint.test.ts`

## Acceptance Criteria
- [ ] Chat berfungsi end-to-end dengan provider tiruan.
- [ ] Input melebihi batas ditolak di server.
- [ ] Error dan ketidaktersediaan tampil ramah.
- [ ] Jawaban dirender aman (tanpa HTML mentah).
- [ ] Tombol AI tidak ditampilkan dalam keadaan rusak.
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
Rate limit ditambahkan di task-05; endpoint di task ini sudah harus memanggil guard rate limit begitu tersedia.