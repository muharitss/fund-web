# Task: Sidebar Drawer

## Metadata
- Phase: 2
- Dependensi: phase-1/task-05, phase-2/task-06
- Estimasi: M
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Drawer navigasi dari sisi kanan pada area mobile.

## Ruang Lingkup
- Tombol menu di header membuka drawer.
- Isi menu dan info lembaga.

## Di Luar Ruang Lingkup
- Bottom navigation.

## Detail Spesifikasi
- Muncul dari **kanan**, tidak keluar dari container 430px.
- Overlay gelap; klik overlay, tombol close, dan tombol Escape menutup drawer.
- Scroll internal; body tidak ikut scroll saat drawer terbuka.
- Animasi slide ringan (hormati `prefers-reduced-motion`).
- Fokus pindah ke drawer saat dibuka dan kembali ke tombol saat ditutup; focus trap.
- Menu: Beranda `/`, Program `/program`, Tentang Kami `/tentang`, Zakat `/zakat`. Menu aktif ditandai.
- Bagian info lembaga: nama, deskripsi singkat, kontak (WhatsApp/email jika ada).
- Menutup otomatis saat navigasi.
- Tidak menambah item ke bottom nav.

## File yang Akan Dibuat/Diubah
- `src/components/shared/right-drawer.tsx`
- `src/components/shared/mobile-header.tsx`
- `src/hooks/use-lock-body-scroll.ts`
- `tests/e2e/drawer.spec.ts` (jika Playwright sudah ada; jika belum, catat untuk phase-9)

## Acceptance Criteria
- [ ] Drawer dari kanan dan tidak melebihi lebar container di layar desktop.
- [ ] Tiga cara menutup berfungsi (overlay, tombol, Escape).
- [ ] Scroll body terkunci saat terbuka.
- [ ] Aksesibel (fokus dan `aria-modal`).
- [ ] Lint, typecheck lulus.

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
Halaman `/zakat` baru lengkap di phase-4; tautan sudah boleh ada karena rutenya akan tersedia (sementara tampilkan halaman placeholder resmi "Segera hadir", bukan 404).