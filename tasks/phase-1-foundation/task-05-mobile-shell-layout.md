# Task: Mobile Shell Layout

## Metadata
- Phase: 1
- Dependensi: phase-1/task-04
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membuat kerangka tampilan mobile-only untuk area user/public, serta kerangka dashboard desktop untuk admin.

## Ruang Lingkup
- Komponen `MobileShell` untuk route group `(public)`, `(user)`, `(auth)`, `(organizer)`.
- Header sticky dengan slot kiri/tengah/kanan.
- Slot bottom navigation (isi dikerjakan di phase-2/task-08).
- Slot drawer kanan (isi dikerjakan di phase-2/task-07).
- Kerangka `AdminShell` (sidebar kiri, header, area konten, breadcrumb).
- Halaman `loading.tsx`, `error.tsx`, `not-found.tsx` dasar.

## Di Luar Ruang Lingkup
- Isi menu bottom nav dan drawer.
- Halaman konten.

## Detail Spesifikasi
**MobileShell**
- Body luar: background netral (slate-100).
- Container: `w-full max-w-[430px] mx-auto min-h-dvh bg-secondary relative`.
- `overflow-x: hidden` pada container; tidak ada horizontal scroll di lebar 320–430px.
- Padding bawah konten = tinggi bottom nav + `env(safe-area-inset-bottom)` agar konten tidak tertutup.
- Elemen fixed (header, bottom nav, drawer, modal) dibatasi lebar container (gunakan wrapper fixed dengan `max-w-[430px] mx-auto inset-x-0`).
- `viewport`: `width=device-width, initial-scale=1, viewport-fit=cover`; `themeColor` emerald.

**AdminShell**
- Layout `src/app/admin/layout.tsx`.
- Sidebar kiri (collapsible di layar < lg), header, breadcrumb, konten.
- Tidak memakai MobileShell.
- Akses dilindungi pada phase-1/task-06 (sementara cukup kerangka).

## File yang Akan Dibuat/Diubah
- `src/components/shared/mobile-shell.tsx`
- `src/components/shared/mobile-header.tsx`
- `src/components/admin/admin-shell.tsx`
- `src/app/(public)/layout.tsx`, `src/app/(user)/layout.tsx`, `src/app/(auth)/layout.tsx`, `src/app/(organizer)/layout.tsx`
- `src/app/admin/layout.tsx`
- `src/app/loading.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx`

## Acceptance Criteria
- [x] Di layar desktop, area user tampil sebagai kolom 430px di tengah.
- [x] Tidak ada horizontal overflow pada lebar 320px.
- [x] Header sticky berfungsi.
- [x] Safe area iOS diterapkan.
- [x] `/admin` tampil dengan layout desktop.
- [x] Lint, typecheck, build lulus.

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
Uji manual di DevTools dengan perangkat iPhone SE (375px), iPhone 14 Pro Max (430px), dan lebar 320px.