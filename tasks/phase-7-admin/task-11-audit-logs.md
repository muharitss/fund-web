# Task: Audit Logs

## Metadata
- Phase: 7
- Dependensi: phase-7/task-01, phase-3/task-05
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Halaman admin untuk menelusuri audit log dan memastikan seluruh aksi penting di aplikasi tercatat secara konsisten.

## Ruang Lingkup
- Halaman `/admin/audit-log` (daftar, filter, detail).
- Audit seluruh aksi yang sudah dibuat di phase-1 sampai 7: verifikasi, status program, role, pencairan, adjustment, konfigurasi zakat, pengaturan, moderasi, ekspor, akses dokumen.
- Helper `writeAuditLog` yang seragam.

## Di Luar Ruang Lingkup
- Pengiriman log ke layanan eksternal (phase-10/task-06).
- Penghapusan atau pengeditan log (dilarang).

## Detail Spesifikasi
- Daftar: filter aktor, tipe aktor (`USER | ADMIN | SYSTEM | WEBHOOK`), aksi, tipe entitas, rentang tanggal; pencarian ID entitas; pagination server-side; urut terbaru.
- Detail: `before`/`after` ditampilkan sebagai diff yang mudah dibaca.
- **Immutable**: tidak ada endpoint, aksi, atau UI untuk mengubah/menghapus `AuditLog`. Jika memungkinkan, tambahkan pembatasan di level database (mis. revoke `UPDATE/DELETE` untuk role aplikasi) dan dokumentasikan.
- **Redaksi**: `writeAuditLog` otomatis menyamarkan field sensitif (`password`, `passwordHash`, `token`, `serverKey`, nomor rekening penuh, `snapToken`) sebelum disimpan.
- **Audit cakupan**: tambahkan test yang memverifikasi aksi kunci menghasilkan audit log (daftar aksi disimpan di konstanta `AUDIT_ACTIONS` untuk konsistensi nama).
- Tulis log dalam transaction yang sama dengan aksi bila memungkinkan, agar tidak ada aksi tanpa jejak.
- Hanya `ADMIN` yang bisa membaca; akses halaman ini sendiri tidak perlu dicatat.
- Retensi: dokumentasikan bahwa log keuangan disimpan tanpa batas waktu sampai kebijakan lembaga menentukan.

## File yang Akan Dibuat/Diubah
- `src/app/admin/audit-log/page.tsx`, `src/app/admin/audit-log/[id]/page.tsx`
- `src/features/audit/services/{write-audit-log.ts,list-audit-logs.ts,redact.ts}`
- `src/features/audit/audit-actions.ts`
- `tests/unit/audit-redact.test.ts`, `tests/integration/audit-coverage.test.ts`

## Acceptance Criteria
- [ ] Aksi-aksi kunci menghasilkan audit log dengan nama aksi dari `AUDIT_ACTIONS`.
- [ ] Field sensitif tidak pernah tersimpan di log.
- [ ] Tidak ada jalur untuk mengubah atau menghapus log.
- [ ] Filter dan detail berfungsi.
- [ ] Non-admin ditolak.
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
Task ini juga bertugas menambal pemanggilan audit yang terlewat di task sebelumnya; catat setiap penambalan di laporan.