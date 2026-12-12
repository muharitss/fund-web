# Analisis Repository — Fund & Zakat

## Status Repository
Kosong selain dokumentasi. Belum ada kode aplikasi, `package.json`, lockfile, ataupun inisialisasi git repository.

## Daftar File & Folder Utama
- `AGENTS.md` — aturan arsitektur, standar kode, keamanan, finansial, AI, dan workflow agent (bagian A–L).
- `prd.md` — gambaran umum produk dan keputusan produk final (176 baris).
- `tasks/` — panduan (`README.md`), daftar global (`00-checklist.md`), dan 11 folder phase (`phase-0-documentation` s.d. `phase-10-deployment`) berisi total 78 file task.

## Package Manager & Lockfile
Belum ada (`package.json` dan lockfile belum tersedia). Karena repository kosong selain dokumentasi, **Phase 1 dimulai dari nol dengan `npm` sebagai package manager default**.

Temuan lingkungan lokal saat analisis:
- `node` terpasang di `/usr/bin/node` (`v26.13.1`), namun `npm` belum ditemukan di `PATH`.
- Tool pendukung tersedia: `mise`, `psql` (PostgreSQL 18.7), dan `docker` (29.10.1).

## Framework & Versi
Belum ada. Akan diinisialisasi pada `phase-1/task-01` (Next.js App Router + TypeScript strict + Tailwind CSS).

## Konfigurasi Database
Belum ada. Skema Prisma dan PostgreSQL akan disiapkan pada `phase-1/task-02`.

## Implementasi yang Perlu Dipertahankan
Tidak ada kode aplikasi. Seluruh dokumen sumber kebenaran (`prd.md`, `AGENTS.md`, `tasks/`) wajib dipertahankan.

## Potensi Konflik dengan `prd.md`
Tidak ada konflik kode. Dua catatan minor untuk diperhatikan:
1. **Case-sensitivity nama file aturan**: file di disk bernama `AGENTS.md` (huruf besar), sedangkan rujukan dokumen menulis `agents.md` (huruf kecil). Di Linux yang case-sensitive, pastikan merujuk `AGENTS.md`.
2. **Versi Node.js lokal**: versi terpasang adalah `v26.13.1` (non-LTS), sedangkan prasyarat standar menyarankan Node.js LTS agar kompatibel penuh dengan Next.js dan Prisma.

## Rekomendasi Langkah Awal Phase 1
1. Pastikan `npm` tersedia di `PATH` dan gunakan Node.js LTS (misalnya melalui `mise`).
2. Inisialisasi git (`git init`) sebelum scaffolding agar seluruh perubahan Phase 1 terlacak.
3. Mulai implementasi secara berurutan dari `phase-1/task-01`.
