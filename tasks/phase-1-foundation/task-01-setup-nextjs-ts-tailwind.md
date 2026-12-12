# Task: Setup Next.js, TypeScript, Tailwind

## Metadata
- Phase: 1
- Dependensi: phase-0/task-03
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membuat fondasi proyek Next.js App Router dengan TypeScript strict, Tailwind CSS, linting, formatting, dan struktur folder modular.

## Ruang Lingkup
- Inisialisasi Next.js versi stabil terbaru (App Router, `src/` directory).
- TypeScript strict.
- Tailwind CSS.
- ESLint + Prettier.
- Struktur folder sesuai `AGENTS.md` dan Detail Spesifikasi di bawah.
- Script npm dasar.
- Setup test runner unit (Vitest).

## Di Luar Ruang Lingkup
- Prisma (task-02), env validation (task-03), komponen UI (task-04).

## Detail Spesifikasi
- `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`, alias `@/*` → `src/*`.
- Struktur awal (folder kosong diberi `.gitkeep`):
  - `src/app/(public)`, `(user)`, `(auth)`, `(organizer)`, `admin`, `api`
  - `src/components/{ui,shared,public,program,donation,zakat,article,account,admin}`
  - `src/features/{auth,users,programs,donations,payments,zakat,organizers,fundraisers,withdrawals,distributions,articles,ai-assistant}`
  - `src/lib/{auth,db,midtrans,cloudinary,ai,validations,utils}`
  - `src/hooks`, `src/types`, `src/config`
  - `tests/{unit,integration,e2e}`
- Script `package.json`:
  - `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `format`, `test` (vitest run).
- `src/lib/utils/cn.ts`: helper `cn()` (clsx + tailwind-merge).
- Halaman `/` sementara menampilkan teks "Fund & Zakat — dalam pengembangan".
- Font: sans-serif modern via `next/font` (misal Plus Jakarta Sans atau Inter).
- `lang="id"` pada `<html>`.
- `.gitignore` mencakup `.env*` kecuali `.env.example`.

## File yang Akan Dibuat/Diubah
- `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc`, `vitest.config.ts`
- `src/app/layout.tsx`, `src/app/globals.css`, `src/app/(public)/page.tsx`
- `src/lib/utils/cn.ts`
- `tests/unit/cn.test.ts`

## Acceptance Criteria
- [x] `npm run dev` berjalan dan `/` tampil.
- [x] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` lulus.
- [x] Struktur folder sesuai spesifikasi.
- [x] Tidak ada dependency yang tidak dipakai.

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
Jika memakai Tailwind v4, konfigurasi token dilakukan di CSS (`@theme`) pada task-04, bukan `tailwind.config`.