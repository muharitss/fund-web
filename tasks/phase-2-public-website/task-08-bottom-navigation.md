# Task: Bottom Navigation

## Metadata
- Phase: 2
- Dependensi: phase-1/task-05
- Estimasi: S
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Bottom navigation tetap dengan tepat 4 menu.

## Ruang Lingkup
- Komponen bottom nav di `MobileShell`.
- State aktif per rute.

## Di Luar Ruang Lingkup
- Menu tambahan (dilarang).

## Detail Spesifikasi
- Tepat 4 item: Beranda `/`, Program `/program`, Kabar `/kabar`, Akun `/akun`.
- Ikon Lucide (mis. `Home`, `HeartHandshake`, `Newspaper`, `User`) + label.
- Fixed di bawah, lebar mengikuti container 430px, `padding-bottom: env(safe-area-inset-bottom)`.
- Touch target minimal 44px.
- Aktif jika path sama atau diawali path item (`/program/xyz` → Program). Beranda aktif hanya pada `/` persis.
- Tidak tampil pada `/masuk`, `/daftar`, `/lupa-password`, dan halaman donasi `/donasi/*` (fokus checkout).
- Konten tidak tertutup (padding bawah di shell sudah menyesuaikan).
- `aria-current="page"` pada item aktif.

## File yang Akan Dibuat/Diubah
- `src/components/shared/bottom-nav.tsx`
- `src/config/navigation.ts`
- `src/components/shared/mobile-shell.tsx`
- `tests/unit/nav-active.test.ts`

## Acceptance Criteria
- [ ] Hanya 4 item.
- [ ] State aktif benar untuk rute turunan.
- [ ] Tidak menutupi konten terbawah.
- [ ] Tersembunyi di halaman auth dan donasi.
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
Rute `/akun` untuk guest menampilkan CTA login (dikerjakan di phase-5/task-01).