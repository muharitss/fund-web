# Task: Security Testing

## Metadata
- Phase: 9
- Dependensi: phase-9/task-11
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Meninjau dan menguji kontrol keamanan aplikasi, lalu memperbaiki temuan sebelum deployment.

## Ruang Lingkup
- Test otomatis untuk kontrol keamanan utama.
- Tinjauan manual dengan checklist.
- Audit dependensi dan secret.

## Di Luar Ruang Lingkup
- Penetration test oleh pihak ketiga (direkomendasikan sebelum production, dilakukan terpisah).

## Detail Spesifikasi
**Test otomatis/semi-otomatis**
- Otorisasi: matriks role × endpoint/halaman (guest, user, organizer, fundraiser, admin); setiap endpoint admin menolak non-admin; IDOR pada donasi, zakat, program, pencairan, dokumen.
- Mass assignment: field `role`, `status`, `userId`, `amount`, `isActive` dari body diabaikan atau ditolak.
- Webhook: signature, replay, nominal berbeda, idempotensi.
- Rate limit: login, register, donasi, zakat, reconcile, AI.
- XSS: payload di deskripsi program, artikel, doa, update, profil, pesan AI → tidak dieksekusi.
- Open redirect pada `callbackUrl`.
- Upload: MIME palsu, ukuran berlebih, ekstensi ganda, dokumen privat tidak dapat diakses tanpa izin.
- CSRF: server action/route yang mengubah data terlindungi (periksa mekanisme bawaan Next.js dan origin check; endpoint API berbasis cookie memverifikasi origin).
- Error handling: tidak ada stack trace, query, atau path internal pada respons.
- Header keamanan: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`/`frame-ancestors`, HSTS (production); sesuaikan CSP agar `snap.js` Midtrans dan Cloudinary tetap berfungsi.
- Cookie sesi: `HttpOnly`, `Secure` (production), `SameSite`.
- Prompt injection AI (hasil dari phase-8/task-06).

**Tinjauan statis**
- `npm audit` (catat temuan dan keputusan), pemeriksaan lisensi/dependensi tak terpakai.
- Pencarian secret (`gitleaks` atau sejenis) pada repository dan riwayat.
- Verifikasi tidak ada `NEXT_PUBLIC_*` yang berisi secret; tidak ada secret di bundle client (periksa output build).

**Laporan**: `docs/security-review.md` berisi temuan, tingkat keparahan, status perbaikan, dan risiko sisa. Temuan kritis/tinggi harus diperbaiki sebelum task dinyatakan selesai.

## File yang Akan Dibuat/Diubah
- `tests/security/*.test.ts`
- `next.config.ts` (header keamanan)
- `docs/security-review.md`

## Acceptance Criteria
- [x] Semua kategori di atas teruji atau ditinjau dan terdokumentasi.
- [x] Tidak ada temuan kritis/tinggi yang terbuka.
- [x] Tidak ada secret di repository maupun bundle client.
- [x] Header keamanan terpasang tanpa merusak Midtrans Snap dan Cloudinary.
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
Aplikasi ini menangani uang dan data pribadi; sangat disarankan audit keamanan independen dan tinjauan kepatuhan hukum (termasuk perlindungan data pribadi dan ketentuan pengumpulan dana di Indonesia) oleh pihak berwenang sebelum beroperasi.