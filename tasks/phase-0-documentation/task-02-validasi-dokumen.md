# Task: Validasi Dokumen

## Metadata
- Phase: 0
- Dependensi: phase-0/task-01
- Estimasi: S
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Memastikan `prd.md`, `agents.md`, dan seluruh file di `tasks/` konsisten, lengkap, dan siap dipakai sebelum implementasi.

## Ruang Lingkup
- Periksa `prd.md` ringkas (±150–250 baris) dan tidak berisi detail teknis.
- Periksa `agents.md` memuat bagian A–L.
- Periksa setiap task file mengikuti template.
- Periksa dependensi antar task valid (tidak melingkar, merujuk task yang ada).
- Tulis hasil ke `docs/doc-validation.md`.

## Di Luar Ruang Lingkup
- Menulis kode.
- Mengubah keputusan produk final.

## Detail Spesifikasi
Checklist validasi:
- Setiap task punya: Metadata, Tujuan, Ruang Lingkup, Di Luar Ruang Lingkup, Detail Spesifikasi, File, Acceptance Criteria, Checklist, Catatan.
- Tidak ada task berestimasi lebih dari L; task L yang terlalu luas dipecah.
- Semua path di `00-checklist.md` sesuai file yang ada.
- Tidak ada pertentangan antara task dan larangan mutlak di `agents.md` bagian L.

Perbaikan kecil (typo, path salah, dependensi keliru) boleh langsung diperbaiki dan dicatat. Konflik substansial dilaporkan sesuai `tasks/README.md`.

## File yang Akan Dibuat/Diubah
- `docs/doc-validation.md`
- File task yang perlu diperbaiki (perbaikan kecil saja)

## Acceptance Criteria
- [x] `docs/doc-validation.md` berisi hasil per poin checklist.
- [x] Semua dependensi valid.
- [x] Konflik substansial (jika ada) dilaporkan, tidak ditebak.

## Checklist Pengerjaan
- [x] Baca prd.md, agents.md, dan task dependensi
- [x] Periksa implementasi yang ada
- [x] Buat rencana
- [x] Implementasi
- [x] Lint (N/A — task dokumentasi)
- [x] Typecheck (N/A — task dokumentasi)
- [x] Test terkait (N/A — task dokumentasi)
- [x] Perbaiki error
- [x] Laporkan hasil

## Catatan
Lint/typecheck/test: N/A untuk task dokumentasi.