# Task: Create Program

## Metadata
- Phase: 6
- Dependensi: phase-6/task-01, phase-2/task-03
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Organizer dapat membuat program berstatus `DRAFT`, menyuntingnya, lalu mengajukannya untuk review.

## Ruang Lingkup
- Halaman `/organizer/program/baru` dan `/organizer/program/[id]/edit`.
- Service pembuatan, pembaruan, dan pengajuan.
- Unggah gambar cover.
- Relasi `Program.organizerId` ke `OrganizerProfile`.

## Di Luar Ruang Lingkup
- Review admin (phase-7/task-02).
- Daftar dan statistik program (task-04).

## Detail Spesifikasi
**Field form**: judul (10–120), kategori, ringkasan (20–200), deskripsi rich text (min 100 karakter), target dana (integer rupiah, min dan maks di `src/config/program.ts`), tanggal mulai, tanggal selesai (opsional, harus setelah mulai), cover (wajib sebelum diajukan), tautan dokumen pendukung (opsional).

**Aturan**
- Hanya organizer dengan `verificationStatus = APPROVED` yang boleh membuat program; lainnya diarahkan ke profil.
- `organizerId` diambil dari session, bukan dari body.
- Slug dibuat dari judul dan dijamin unik (tambahkan akhiran acak jika bentrok); slug tidak berubah setelah program publik.
- Status awal `DRAFT`. Transisi organizer: `DRAFT → PENDING` (ajukan), `REJECTED → DRAFT` (revisi). Organizer tidak bisa mengubah ke `APPROVED/ACTIVE/SUSPENDED`.
- Edit hanya di status `DRAFT` atau `REJECTED`. Program `PENDING/ACTIVE` terkunci untuk field inti (judul, target, kategori); update konten dilakukan lewat Program Update (task-07).
- Deskripsi disanitasi saat disimpan dan saat ditampilkan.
- Validasi kelengkapan saat ajukan (cover, deskripsi, target). Gagal → daftar kesalahan jelas.
- Kategori `ZAKAT` pada program: pastikan dana tercatat sebagai `fundType = ZAKAT` sesuai aturan pemisahan di `agents.md`; jika alur ini belum didefinisikan, **laporkan sebagai konflik/pertanyaan** dan jangan menebak.
- Setiap perubahan status tercatat di audit log.

## File yang Akan Dibuat/Diubah
- `src/app/(organizer)/organizer/program/baru/page.tsx`, `.../[id]/edit/page.tsx`
- `src/features/programs/services/{create-program.ts,update-program.ts,submit-program.ts}`
- `src/lib/validations/program.ts`, `src/config/program.ts`
- `src/lib/utils/slug.ts`
- `tests/unit/slug.test.ts`, `tests/integration/create-program.test.ts`

## Acceptance Criteria
- [ ] Organizer terverifikasi bisa membuat dan mengajukan program.
- [ ] Organizer belum terverifikasi ditolak di server.
- [ ] Organizer tidak bisa mengedit program milik organizer lain.
- [ ] Transisi status tidak sah ditolak.
- [ ] Slug unik teruji.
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
Editor rich text: pilih library ringan dan catat alasannya; output wajib melewati sanitasi.