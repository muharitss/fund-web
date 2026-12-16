# Task: RBAC Admin Granular (Segregation of Duties)

## Metadata
- Phase: 15
- Dependensi: phase-7/task-01, phase-7/task-04
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Memecah hak akses internal pengelola `/admin` agar mendukung **pemisahan tugas (*segregation of duties*)** — misalnya antara **Super Admin**, **Finance/Bendahara**, **Verifikator Program & Lembaga**, dan **Moderator Konten & AI** — dengan enforcement penuh di server.

## Ruang Lingkup
- Enum `AdminSubRole` (`SUPER_ADMIN`, `FINANCE`, `VERIFIER`, `MODERATOR`) atau field `adminPermissions String[]` pada `User` (dengan backward compatibility bagi `Role.ADMIN` yang sudah ada = `SUPER_ADMIN`).
- Helper guard server-side `requireAdminPermission(...)` di `src/lib/auth/guards.ts`.
- Penyesuaian navigasi sidebar admin (`src/config/admin-navigation.ts`) dan seluruh route/Server Action admin agar mengecek permission spesifik.
- Pengelolaan sub-role admin di `/admin/pengguna/[id]`.

## Di Luar Ruang Lingkup
- User biasa mengubah role atau permission dirinya sendiri (tetap dilarang keras).

## Detail Spesifikasi
**Matriks Hak Akses Default**
- `SUPER_ADMIN`: akses penuh seluruh modul admin + kelola user/role + `SiteSetting` + `AuditLog`.
- `FINANCE`: akses transaksi donasi/zakat, rekonsiliasi, pencairan (`Withdrawal` approve/pay), `FinancialLedger` adjustment, laporan keuangan. **Tidak bisa** memverifikasi organizer atau menyetujui program baru.
- `VERIFIER`: akses verifikasi `OrganizerProfile` (termasuk melihat `VerificationDocument` privat), review `Program`, review `FundraiserApplication`, aduan program. **Tidak bisa** membayar `Withdrawal` atau mengubah `FinancialLedger`.
- `MODERATOR`: akses moderasi `DonationPrayer`, `Article`, dan `AIKnowledgeBase` / `AIFAQ`.

**Keamanan**
- Setiap perubahan `adminSubRole` dicatat ke `AuditLog` (`action: "ADMIN_SUBROLE_CHANGED"`) dan menaikkan `tokenVersion` target user agar sesi lama langsung memperbarui izin.
- Hanya `SUPER_ADMIN` yang dapat mengubah role atau menonaktifkan admin lain (dan tidak boleh mencabut `SUPER_ADMIN` terakhir yang aktif).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/auth/permissions.ts`
- `src/lib/auth/guards.ts`
- `src/config/admin-navigation.ts`
- `src/features/users/services/change-role.ts`
- `src/features/withdrawals/actions/withdrawal-actions.ts`
- `src/features/organizers/actions/organizer-actions.ts`
- `src/features/programs/actions/admin-program-actions.ts`
- `tests/security/admin-rbac.test.ts`

## Acceptance Criteria
- [x] `FINANCE` ditolak (403) saat mencoba approve organizer/program.
- [x] `VERIFIER` ditolak (403) saat mencoba approve/pay `Withdrawal` atau membuat `FinancialLedger` adjustment.
- [x] `MODERATOR` tidak dapat mengakses dokumen privat organizer atau transaksi keuangan sensitif.
- [x] Tidak bisa mencabut satu-satunya `SUPER_ADMIN` aktif.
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
Pastikan admin hasil `bootstrap-production.ts` dan seed default mendapat `SUPER_ADMIN` secara otomatis.
