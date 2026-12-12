# Task: Design System

## Metadata
- Phase: 1
- Dependensi: phase-1/task-01
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membangun design token dan komponen UI dasar yang reusable, konsisten, dan mobile-friendly untuk seluruh aplikasi.

## Ruang Lingkup
- Design token: warna, tipografi, radius, shadow, spacing.
- Komponen dasar di `src/components/ui`.
- Helper format Rupiah dan tanggal.
- Halaman preview dev `/dev/ui` (hanya aktif di development).

## Di Luar Ruang Lingkup
- Layout shell, drawer navigasi, bottom nav (task-05 dan phase-2).

## Detail Spesifikasi
**Warna (token semantik)**
- `primary`: emerald (600 utama, 700 hover/pressed, 50 latar lembut)
- `secondary`: off-white (#FAFAF7 atau setara)
- `neutral`: slate (teks 900/700/500, border 200)
- `success`: green, `warning`: amber, `danger`: red
- Hijau dipakai untuk aksi utama dan aksen, bukan seluruh latar.

**Tipografi**: skala `xs, sm, base, lg, xl, 2xl`; heading semibold; line-height nyaman untuk Bahasa Indonesia.

**Komponen** (semua TypeScript, props terketik, mendukung `className`):
Button (variant: primary/secondary/outline/ghost/danger; size: sm/md/lg; loading; min tinggi 44px), Input, Textarea, Select, Badge, Card, Modal, Drawer (prop `side: "left" | "right"`), BottomSheet, Tabs, ProgressBar, Avatar, Skeleton, Toast (provider + hook), Pagination, EmptyState, ErrorState, LoadingState.

**Aturan**
- Aksesibilitas: label untuk input, `aria-*` untuk modal/drawer, focus trap, tutup dengan Escape.
- Icon dari `lucide-react` saja.
- Modal/Drawer/BottomSheet mendukung mode "contained" agar bisa dibatasi lebar container 430px.

**Formatter** (`src/lib/utils/format.ts`)
- `formatRupiah(value: Decimal | number | string)` → "Rp 1.250.000"
- `formatDate(date, pattern?)` → zona `Asia/Jakarta`, locale `id-ID`
- `formatRelativeTime(date)` → "3 hari lalu"

## File yang Akan Dibuat/Diubah
- `src/app/globals.css` (token)
- `src/components/ui/*.tsx`
- `src/lib/utils/format.ts`
- `src/app/dev/ui/page.tsx`
- `tests/unit/format.test.ts`

## Acceptance Criteria
- [x] Semua komponen tersedia dan tampil di `/dev/ui`.
- [x] `/dev/ui` mengembalikan 404 di production.
- [x] Button memiliki tinggi minimal 44px.
- [x] Drawer mendukung sisi kanan.
- [x] Formatter teruji (termasuk zona Asia/Jakarta).
- [x] Tidak ada emoji sebagai icon.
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
Boleh memakai primitive headless (misal Radix) untuk aksesibilitas jika dicatat alasannya; hindari library UI berat yang tidak dibutuhkan.