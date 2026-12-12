# Task: Prayer Moderation

## Metadata
- Phase: 7
- Dependensi: phase-7/task-01, phase-3/task-02, phase-3/task-05
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Admin memoderasi doa donatur sebelum tampil publik.

## Ruang Lingkup
- Halaman `/admin/doa` dengan antrean moderasi.
- Aksi setujui, tolak, dan setujui massal.

## Di Luar Ruang Lingkup
- Moderasi otomatis berbasis AI.
- Balasan atau komentar pada doa.

## Detail Spesifikasi
- Antrean: doa berstatus `PENDING` yang donasinya sudah `PAID`, urut terlama dulu. Filter status (Menunggu, Disetujui, Ditolak) dan program.
- Doa yang donasinya belum `PAID` tidak muncul di antrean aktif (belum layak ditinjau) dan tidak pernah tampil publik.
- Aksi: `APPROVED`, `REJECTED` (alasan opsional namun disarankan), dapat dibatalkan ke `PENDING`.
- Aksi massal maksimal 50 item per permintaan, divalidasi di server.
- Tampilan admin: isi doa, nama asli donor (admin boleh melihat), apakah anonim, program, tanggal. Publik hanya melihat nama tampilan ("Hamba Allah" untuk anonim).
- Saat render publik, teks doa di-escape/disanitasi; tidak ada HTML.
- Doa yang disetujui lalu ditolak kembali langsung hilang dari publik (revalidate tag).
- Audit log per aksi (id doa, status sebelum dan sesudah, aktor).
- Pedoman moderasi singkat ditampilkan di halaman (konten yang ditolak: SARA, iklan/spam, data pribadi, ujaran kebencian).

## File yang Akan Dibuat/Diubah
- `src/app/admin/doa/page.tsx`
- `src/features/prayers/services/{list-moderation-queue.ts,moderate-prayer.ts,bulk-moderate.ts}`
- `tests/integration/prayer-moderation.test.ts` (donasi belum PAID, anonim, massal, non-admin)

## Acceptance Criteria
- [ ] Hanya doa dari donasi `PAID` yang tampil di antrean dan bisa disetujui.
- [ ] Doa non-approved tidak pernah tampil publik.
- [ ] Anonim tetap "Hamba Allah" di publik.
- [ ] Aksi massal terbatas dan tercatat.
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
Tidak ada.