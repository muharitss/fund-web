# Task: Program Management (Admin)

## Metadata
- Phase: 7
- Dependensi: phase-7/task-01, phase-6/task-02
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Admin meninjau, menyetujui, menolak, mengaktifkan, menangguhkan, dan mengelola program serta kontennya.

## Ruang Lingkup
- Daftar dan detail program di `/admin/program`.
- Aksi review dan perubahan status.
- Pengaturan unggulan (`isFeatured`).
- Moderasi update program.

## Di Luar Ruang Lingkup
- Pencairan dan penyaluran (task-05, task-06).

## Detail Spesifikasi
**Daftar**: filter status, kategori, organizer; pencarian judul; urut terbaru; pagination server-side.

**Transisi status (hanya admin)**
- `PENDING → APPROVED` (setuju), `PENDING → REJECTED` (wajib alasan min 10 karakter).
- `APPROVED → ACTIVE` (aktifkan; set `publishedAt`; bisa digabung dengan persetujuan lewat opsi "Setujui dan aktifkan").
- `ACTIVE → SUSPENDED` (wajib alasan), `SUSPENDED → ACTIVE` (pulihkan).
- `ACTIVE → COMPLETED` (tutup program: target tercapai, masa berakhir, atau keputusan admin).
- Transisi lain ditolak. Peta transisi ada di satu modul (`program-status.ts`) dan diuji.
- Setiap transisi: dalam `$transaction`, audit log (before/after), notifikasi ke organizer.

**Penangguhan dan donasi**
- Program `SUSPENDED/COMPLETED` tidak menerima donasi baru (sudah dijaga form donasi).
- Donasi `PENDING` yang masuk saat penangguhan tetap diproses webhook-nya; tidak ada penghapusan transaksi.

**Konten**
- Admin boleh mengubah `isFeatured` dan menyembunyikan `ProgramUpdate` yang melanggar (flag `isHidden`, tidak menghapus).
- Admin tidak mengubah `targetAmount`/`collectedAmount` dari UI ini; koreksi finansial lewat mekanisme adjustment (task-03).

**Detail**: tampilkan data organizer, dokumen pendukung (akses privat tercatat), statistik donasi, riwayat perubahan status dari audit log.

## File yang Akan Dibuat/Diubah
- `src/app/admin/program/page.tsx`, `src/app/admin/program/[id]/page.tsx`
- `src/features/programs/services/{review-program.ts,change-program-status.ts}`
- `src/features/programs/program-status.ts`
- `tests/unit/program-status.test.ts`, `tests/integration/admin-program-review.test.ts`

## Acceptance Criteria
- [ ] Semua transisi sah berfungsi; transisi tidak sah ditolak.
- [ ] Penolakan dan penangguhan wajib alasan.
- [ ] Setiap perubahan tercatat di audit log dan memicu notifikasi.
- [ ] Non-admin ditolak di server.
- [ ] Admin tidak bisa mengubah nominal dana dari halaman ini.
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
Penambahan kolom `isHidden` pada `ProgramUpdate` memerlukan migrasi baru.