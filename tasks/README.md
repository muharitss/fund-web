# Folder `tasks/`

Folder ini memecah seluruh pekerjaan Fund & Zakat menjadi **task kecil** yang masing-masing bisa diselesaikan dalam **satu sesi agent**.

## Cara Menggunakan

1. Buka `tasks/00-checklist.md`, cari task pertama yang belum selesai dan semua dependensinya sudah selesai.
2. Buka file task tersebut.
3. Baca `prd.md`, `agents.md`, file task, dan file task dependensinya.
4. Kerjakan sesuai workflow di `agents.md` bagian J.
5. Update status dan checklist di file task.
6. Centang task di `tasks/00-checklist.md`.
7. Lanjut ke task berikutnya di sesi baru.

## Konvensi Penamaan

- Folder phase: `phase-<nomor>-<nama>/` (contoh: `phase-3-donation/`)
- File task: `task-<dua digit>-<nama-kebab-case>.md` (contoh: `task-05-webhook-midtrans.md`)
- Referensi antar task ditulis sebagai `phase-<n>/task-<nn>` (contoh: `phase-3/task-04`).

## Konvensi Status

Di bagian Metadata setiap file task, pindahkan tanda `x`:

- Belum dikerjakan: `Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai`
- Sedang dikerjakan: `Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai`
- Selesai: `Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai`

Task hanya boleh ditandai **Selesai** jika lint, typecheck, dan test terkait lulus serta Definition of Done di `agents.md` terpenuhi.

## Aturan

- **Satu sesi = satu task file.**
- Jangan kerjakan task yang dependensinya belum selesai.
- Detail teknis (business rules, API, validasi) hidup di file task, bukan di `prd.md`.
- Jika spesifikasi task perlu diubah, tulis alasan di bagian **Catatan** task tersebut.

## Melaporkan Konflik

Jika task bertentangan dengan `prd.md` atau `agents.md`:

1. Berhenti mengerjakan.
2. Tambahkan bagian `## Konflik` di file task:
   - Isi yang bertentangan (kutip baris dan file).
   - Dampak jika dilanjutkan.
   - Usulan penyelesaian.
3. Laporkan ke pemilik produk dan tunggu keputusan.