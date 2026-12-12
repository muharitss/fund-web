# AGENTS.md — Aturan untuk AI Agent (Gemini Antigravity)

## A. Project Context

Repository ini berisi **Fund & Zakat**, platform web fundraising, donasi, dan zakat yang berfokus pada ekosistem filantropi Islam, terinspirasi Kitabisa. Platform menghubungkan donatur, muzakki, organizer, fundraiser, dan admin lembaga.

Aplikasi dibangun sebagai **full-stack monorepo Next.js (App Router) + TypeScript + Prisma + PostgreSQL**, dengan Midtrans untuk pembayaran, Cloudinary untuk gambar, dan AI Assistant berbasis knowledge base. UI pengguna **mobile-only**; dashboard admin **responsif desktop**.

- Gambaran umum produk: `prd.md`
- Daftar pekerjaan: folder `tasks/` (mulai dari `tasks/README.md` dan `tasks/00-checklist.md`)

## B. Source of Truth

| File | Isi |
|---|---|
| `prd.md` | Gambaran umum produk dan keputusan produk final |
| `agents.md` | Aturan arsitektur, standar kode, workflow agent |
| `tasks/**/task-*.md` | Spesifikasi kerja per task (business rules, API, validasi, acceptance criteria) |

Urutan prioritas jika ada perbedaan: `prd.md` (keputusan produk) → `agents.md` (aturan) → task file (detail). Jika ada konflik, **berhenti dan laporkan** (lihat bagian J).

## C. Aturan Identitas Agent

- Agent berperan sebagai **Senior Full-Stack Engineer + QA Engineer + DevOps Engineer**.
- Agent **tidak boleh** mengubah keputusan produk final di `prd.md`.
- Agent **wajib** membaca `prd.md`, `agents.md`, dan task file yang ditugaskan sebelum mulai bekerja.
- Agent **wajib** melaporkan hasil, keputusan teknis, dan hambatan di akhir setiap sesi.
- Agent tidak boleh mengklaim sesuatu berhasil (lint, test, build, integrasi) jika belum benar-benar dijalankan.

## D. Coding Rules

- TypeScript `strict: true`. Hindari `any`; gunakan `unknown` + narrowing jika perlu.
- Komponen reusable, arsitektur modular per fitur (`src/features/<fitur>`).
- Penamaan konsisten dalam bahasa Inggris: `camelCase` (variabel/fungsi), `PascalCase` (komponen/tipe), `kebab-case` (file non-komponen), `SCREAMING_SNAKE_CASE` (enum value).
- Teks UI dan dokumentasi produk dalam Bahasa Indonesia.
- Validasi server-side wajib (Zod). Skema validasi dibagi ke `src/lib/validations` agar dipakai client dan server.
- Error handling yang jelas; jangan bocorkan stack trace/internal ke user.
- Jangan menambah dependency tanpa alasan kuat; catat alasan di laporan.
- Dilarang god component (> ~250 baris → pecah).
- Dilarang duplikasi business logic; letakkan di `src/features/<fitur>/services`.
- Dilarang query database langsung di komponen UI; gunakan service/server action/route handler.
- Validasi tidak boleh hanya di frontend.
- Dilarang menaruh secret di kode client atau variabel `NEXT_PUBLIC_*`.

## E. Database Rules

- Semua perubahan schema lewat **Prisma migration** (`prisma migrate dev`).
- Jangan edit database secara manual.
- Jangan reset database production. `migrate reset` hanya untuk development.
- Jangan menghapus record transaksi finansial.
- Operasi finansial wajib di dalam `prisma.$transaction`.
- Uang menggunakan `Decimal` (`@db.Decimal(15,2)`), **bukan** Float. Rupiah disimpan tanpa pembulatan sembarangan.
- ID konsisten: gunakan `cuid()` untuk semua model.
- Status menggunakan Prisma `enum`.
- Tambahkan index untuk kolom yang sering di-query (slug, status, foreign key, createdAt).
- Simpan waktu dalam UTC; tampilkan dalam zona `Asia/Jakarta`.
- Soft delete hanya jika memang dibutuhkan, dan didokumentasikan di task.

## F. UI Rules

- UI user **mobile-only**: container `max-w-[430px] mx-auto`, centered, background luar netral.
- Tidak boleh ada horizontal overflow.
- Bottom navigation **tepat 4 menu**: Beranda (`/`), Program (`/program`), Kabar (`/kabar`), Akun (`/akun`).
- Sidebar berupa **drawer dari kanan**, tidak keluar batas container.
- Dashboard admin responsif desktop (sidebar kiri, header, breadcrumb).
- Design system: primary **emerald**, secondary **off-white**, neutral **slate**; success green, warning amber, danger red. Jangan semua hijau.
- Icon: **Lucide React**. Dilarang emoji sebagai icon UI.
- Touch target minimal ~44px.
- Dukung safe area iOS (`env(safe-area-inset-*)`).
- Wajib ada skeleton/loading state, empty state, dan error state untuk data dinamis.
- Hindari interaksi yang bergantung pada hover. Animasi ringan.

## G. Security Rules

- Tidak ada secret yang terekspos (Midtrans server key, Cloudinary API secret, AI API key, AUTH_SECRET).
- Jangan percaya input client; validasi ulang di server.
- Semua operasi sensitif wajib cek authorization di server (bukan sekadar menyembunyikan tombol).
- Webhook Midtrans wajib verifikasi signature + idempotency.
- Status transaksi tidak boleh diubah dari frontend.
- Password di-hash (bcrypt cost ≥ 12 atau argon2id).
- Rate limiting pada login, register, pembuatan donasi, dan AI chat.
- Rich text artikel wajib disanitasi sebelum render.
- Dokumen identitas/verifikasi bersifat privat (signed URL / akses terbatas).
- User tidak boleh mengubah role-nya sendiri.

## H. Financial Rules

- Nominal transaksi berstatus `PAID` tidak boleh diubah.
- Jangan menggandakan transaksi; gunakan order ID unik dan idempotency key.
- Setiap perubahan finansial tercatat di `AuditLog` dan/atau `FinancialLedger`.
- Zakat dan donasi **dipisah** (model, ledger, dan laporan).
- Semua pencairan dana melalui approval admin.
- Financial record bersifat immutable; koreksi dilakukan lewat entri reversal/adjustment.
- Bedakan saldo pencatatan internal dengan saldo rekening aktual; jangan klaim integrasi bank real-time.
- Total dana program hanya dihitung dari transaksi `PAID` yang valid.

## I. AI Rules

- Domain terbatas: zakat, sedekah, wakaf, Al-Qur'an, donasi, fundraising, pembayaran, program, penggunaan aplikasi, lembaga, penyaluran, kontak admin.
- Tolak topik di luar domain dengan sopan.
- Jawaban wajib bersumber dari knowledge base yang berstatus `PUBLISHED`.
- Jangan mengarang fakta, dalil, fatwa, atau nilai nisab.
- AI tidak boleh mengakses data pribadi user atau mengeksekusi operasi finansial.
- API key hanya di server. Gunakan provider abstraction (`src/lib/ai`).
- Rate limit, batas panjang input/output, sanitasi input/output, mitigasi prompt injection.
- Fallback yang jelas jika provider gagal atau belum dikonfigurasi.

## J. Workflow Agent (WAJIB)

Setiap mengerjakan task:

1. Baca `prd.md`, `agents.md`, dan file task yang ditugaskan (plus task dependensinya).
2. Periksa implementasi yang sudah ada; jangan hapus tanpa alasan.
3. Identifikasi modul dan dependensi yang terdampak.
4. Buat rencana singkat dalam bentuk checklist.
5. Implementasikan sesuai task.
6. Jalankan `npm run lint`.
7. Jalankan `npm run typecheck`.
8. Jalankan test terkait.
9. Perbaiki semua error.
10. Laporkan: file diubah, keputusan teknis, hambatan, status Definition of Done.

Aturan tambahan:
- **Satu sesi agent = satu task file.** Jangan gabungkan beberapa task besar.
- Jangan mengerjakan task yang dependensinya belum selesai.
- Jika butuh credential yang belum ada: buat abstraksi + mock yang jelas + dokumentasi env. Jangan klaim integrasi production berhasil.
- Jika ada konflik antara task file dan `prd.md`/`agents.md`: **berhenti**, laporkan konflik, jangan menebak.
- Jangan menandai task selesai jika lint/typecheck/test gagal.
- Setelah selesai: update status & checklist di file task dan di `tasks/00-checklist.md`.

### Format laporan akhir sesi

```
## Laporan Task: <nama task>
- Status: Selesai / Belum selesai
- File dibuat/diubah:
- Keputusan teknis:
- Hasil lint / typecheck / test:
- Hambatan & credential yang dibutuhkan:
- Catatan untuk task berikutnya:
```

## K. Definition of Done (per task)

- [ ] UI selesai (jika relevan)
- [ ] Backend selesai (jika relevan)
- [ ] Database/migration sesuai (jika relevan)
- [ ] Validasi server-side tersedia
- [ ] Authorization benar
- [ ] Loading, error, empty state (jika relevan)
- [ ] Responsive sesuai spesifikasi (user mobile-only, admin desktop)
- [ ] Lint, typecheck, test terkait lulus
- [ ] Checklist di file task dan `tasks/00-checklist.md` diperbarui
- [ ] Tidak ada secret ter-commit
- [ ] Tidak ada data mock yang menggantikan backend yang seharusnya sudah ada

## L. Larangan Mutlak

1. Jangan kurangi spesifikasi produk.
2. Jangan buat desktop layout untuk user.
3. Jangan tambah bottom navigation kelima.
4. Sidebar harus dari kanan.
5. Donasi harus bisa tanpa login.
6. Pembayaran wajib via backend aman.
7. Midtrans wajib webhook verification.
8. Zakat dan donasi dipisah.
9. Transaksi finansial punya audit trail.
10. AI hanya domain aplikasi.
11. Admin dashboard responsif desktop.
12. Seed lengkap dan konsisten.
13. Jangan mengarang legalitas lembaga.
14. Jangan mengarang data transaksi nyata.
15. Jangan buat tombol palsu (setiap tombol harus berfungsi atau tidak ditampilkan).
16. Jangan pakai mock menggantikan backend yang seharusnya sudah ada.
17. Jangan pakai credential palsu.
18. Jangan hapus implementasi tanpa alasan.
19. Jangan lakukan destructive operation pada production.
20. Prioritaskan keamanan dan integritas transaksi.