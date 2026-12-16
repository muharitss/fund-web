# Task: PWA Manifest, Ikon & Offline-Shell Aman

## Metadata
- Phase: 16
- Dependensi: phase-1/task-05, phase-10/task-02
- Estimasi: M
- Status: [x] Selesai | [ ] Sedang dikerjakan | [ ] Belum

## Tujuan
Menjadikan aplikasi web mobile-first **Fund & Zakat** dapat diinstal layaknya aplikasi native melalui **Progressive Web App (PWA)** lengkap dengan `manifest.webmanifest`, ikon, halaman offline yang ramah, serta aturan cache yang ketat agar data sensitif tidak pernah tersimpan offline.

## Ruang Lingkup
- File `src/app/manifest.ts` (atau `public/manifest.webmanifest`) dan ikon aplikasi (192x192, 512x512, maskable, apple-touch-icon).
- Service Worker minimal & aman (`public/sw.js` + registrasi opsional di production) + halaman `/offline`.
- Prompt instalasi *"Pasang Aplikasi"* yang halus di menu drawer kanan atau halaman `/akun` (hanya muncul bila browser mendukung `beforeinstallprompt` / iOS instruksi singkat).

## Di Luar Ruang Lingkup
- Mengubah aplikasi menjadi aplikasi native Play Store / App Store.
- Caching API transaksi, session auth, dokumen privat, atau halaman `/admin/*` di Service Worker.

## Detail Spesifikasi
**Aturan Keamanan Service Worker**
- **Strictly Network-Only** (tidak pernah di-cache) untuk seluruh rute `/api/*`, `/akun/*`, `/organizer/*`, `/admin/*`, `/donasi/*`, `/zakat/status/*`, dan `/masuk`/`/daftar`.
- Service Worker hanya meng-cache aset statis (`/_next/static/*`, ikon) dan fallback ke `/offline` ketika navigasi dokumen gagal karena perangkat offline.
- Sesuaikan CSP di `src/lib/security/headers.ts` (`worker-src 'self'`, `manifest-src 'self'`) agar registrasi Service Worker tidak diblokir browser.

## File yang Akan Dibuat/Diubah
- `src/app/manifest.ts`
- `public/icons/*`
- `public/sw.js`
- `src/app/(public)/offline/page.tsx`
- `src/components/shared/pwa-install-prompt.tsx`
- `src/lib/security/headers.ts`
- `tests/unit/pwa-sw-rules.test.ts`

## Acceptance Criteria
- [x] Manifest valid (tervalidasi unit test `pwa-sw-rules.test.ts` & `next build`; audit Lighthouse browser manual belum dijalankan).
- [x] Service Worker tidak pernah meng-cache respons API, sesi auth, maupun rute privat/finansial.
- [x] Halaman `/offline` tampil rapi pada `max-w-[430px]` saat koneksi terputus.
- [x] Lint, typecheck, test terkait lulus.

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
Sesuai `prd.md`, PWA adalah enhancement di atas aplikasi web mobile-first tanpa menambah menu bottom navigation kelima.
