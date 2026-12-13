# Task: E2E Tests

## Metadata
- Phase: 9
- Dependensi: phase-9/task-11
- Estimasi: L
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Uji end-to-end di browser untuk alur pengguna utama, termasuk pemeriksaan responsif.

## Ruang Lingkup
- Setup Playwright.
- Skenario e2e utama.
- Pemeriksaan responsif.

## Di Luar Ruang Lingkup
- Uji beban.

## Detail Spesifikasi
- Playwright dengan server aplikasi lokal dan database test yang di-seed; mode gateway mock (`MockPaymentGateway` + tombol simulasi dev dari phase-3/task-06). Tanpa Midtrans nyata.
- Proyek perangkat: mobile (375x667 dan 430x932) untuk area user; desktop (1280x800) untuk admin.
- Skenario:
  1. Guest berdonasi: beranda → program → donasi → bayar (mock) → status `PAID` → total program naik.
  2. User login: donasi → riwayat menampilkan donasi → ringkasan di akun.
  3. Hitung zakat: kalkulator penghasilan/maal/fitrah → tunaikan → status.
  4. Admin approve program organizer → muncul di publik.
  5. Admin moderasi doa → doa tampil di detail program.
  6. AI Assistant: buka chat, pertanyaan di domain terjawab dari KB (provider tiruan), pertanyaan di luar domain ditolak.
  7. Navigasi: bottom nav tepat 4 item, drawer dari kanan (buka, tutup via overlay/tombol/Escape).
  8. Proteksi: non-admin ke `/admin` ditolak.
- Pemeriksaan layout: tidak ada horizontal overflow pada 320, 375, 430 px (`scrollWidth <= clientWidth`); container user 430 px terpusat di layar desktop; bottom nav tidak menutupi konten terbawah.
- Aksesibilitas dasar: periksa dengan `@axe-core/playwright` pada halaman kunci, laporkan temuan serius.
- Artefak: trace dan screenshot saat gagal; tidak menyimpan data sensitif.

## File yang Akan Dibuat/Diubah
- `playwright.config.ts`
- `tests/e2e/*.spec.ts`, `tests/e2e/helpers/*`
- `package.json` (script `test:e2e`)

## Acceptance Criteria
- [ ] Delapan skenario berjalan dan lulus (spec `tests/e2e/*.spec.ts` tersedia; belum dijalankan karena browser Playwright & PostgreSQL lokal tidak terpasang/aktif di lingkungan agent).
- [ ] Tidak ada overflow horizontal pada lebar yang diuji (cek di `tests/e2e/navigation-layout-a11y.spec.ts`, menunggu run browser).
- [x] Tidak ada panggilan ke layanan pembayaran/AI nyata.
- [ ] Temuan aksesibilitas serius tercatat atau diperbaiki (cek `@axe-core/playwright` terpasang di spec, menunggu run browser).
- [x] Lint, typecheck lulus.

## Checklist Pengerjaan
- [x] Baca prd.md, agents.md, dan task dependensi
- [x] Periksa implementasi yang ada
- [x] Buat rencana
- [x] Implementasi
- [x] Lint
- [x] Typecheck
- [ ] Test terkait
- [x] Perbaiki error
- [x] Laporkan hasil

## Catatan
Jika browser Playwright tidak dapat dipasang di lingkungan agent, laporkan; jangan klaim lulus.