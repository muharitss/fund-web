# Task: Program Detail

## Metadata
- Phase: 2
- Dependensi: phase-2/task-02
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Halaman `/program/[slug]` yang informatif, dengan tab konten dan tombol donasi melayang.

## Ruang Lingkup
- Hero, info utama, progress, tombol share.
- Tab: Keterangan, Kabar Terbaru, Donatur, Doa.
- Info organizer dan fundraiser (jika ada referral).
- Floating CTA "Donasi Sekarang".
- Schema `ProgramUpdate`.

## Di Luar Ruang Lingkup
- Form donasi (phase-3).
- Pembuatan update oleh organizer (phase-6/task-07).

## Detail Spesifikasi
- `ProgramUpdate`: id, programId, title, content, imageUrl?, `publishedAt`, timestamps.
- Slug tidak ditemukan atau program non-publik → `notFound()`.
- Progress = `collectedAmount / targetAmount`, dibatasi tampilan 100% (nilai asli tetap ditampilkan). Target 0 ditangani tanpa pembagian nol.
- Sisa hari dari `endDate`; tampil "Tanpa batas waktu" jika kosong; "Berakhir" jika lewat.
- Tab Donatur: daftar donasi `PAID` terbaru (nama atau "Hamba Allah" jika anonim, nominal, waktu relatif). Sebelum phase-3 selesai, tampilkan empty state.
- Tab Doa: hanya `APPROVED`.
- Tab Kabar Terbaru: `ProgramUpdate` urut terbaru.
- Deskripsi (rich text) **wajib disanitasi** sebelum render (mis. `sanitize-html` / `isomorphic-dompurify`).
- Share: Web Share API jika tersedia, fallback salin tautan + toast. Tautan memakai `NEXT_PUBLIC_APP_URL`.
- Floating CTA fixed di bawah dalam lebar container, menuju `/donasi/[programId]`; disembunyikan atau dinonaktifkan jika program `COMPLETED` atau kedaluwarsa. Tidak menutupi konten.
- Parameter `?ref=KODE` disimpan sementara (cookie/session) untuk atribusi fundraiser (dipakai di phase-6/task-06); validasi dilakukan nanti, di sini cukup simpan.
- Metadata SEO: title, description, Open Graph (cover).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/app/(public)/program/[slug]/page.tsx`
- `src/features/programs/services/get-program-detail.ts`
- `src/components/program/*` (hero, progress, tabs, share, donor-list, prayer-list, floating-cta)
- `src/lib/utils/sanitize.ts`
- `tests/unit/progress.test.ts`, `tests/unit/sanitize.test.ts`

## Acceptance Criteria
- [x] Slug tidak valid atau program non-publik menghasilkan 404.
- [x] Semua tab berfungsi dengan empty state.
- [x] HTML berbahaya (`<script>`, `onerror`) dihapus dari deskripsi.
- [x] CTA tidak menutupi konten dan tetap di dalam container 430px.
- [x] Program selesai tidak bisa didonasikan dari CTA.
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
Daftar donatur nyata bergantung pada model Donation di phase-3; kerjakan dengan query yang aman jika tabel belum ada (gunakan empty state, jangan data palsu).