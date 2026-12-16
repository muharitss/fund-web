# Task: Kepatuhan UU PDP — Ekspor Data Pribadi & Anonimisasi Akun

## Metadata
- Phase: 16
- Dependensi: phase-5/task-05, phase-15/task-01
- Estimasi: L
- Status: [x] Selesai | [ ] Sedang dikerjakan | [ ] Belum

## Tujuan
Menyiapkan fitur hak subjek data sesuai **UU Perlindungan Data Pribadi (UU PDP)** — yaitu **Unduh Data Pribadi (Portabilitas)** dan **Permintaan Penghapusan / Anonimisasi Identitas Akun** — dengan tetap menjaga aturan ketat bahwa **record transaksi finansial bersifat immutable dan tidak boleh dihapus**.

## Ruang Lingkup
- Endpoint/fitur **"Unduh Data Saya"** (`/api/account/export-data`) dalam format JSON terstruktur untuk user login.
- Alur **"Tutup & Anonimkan Akun"** di `/akun/profil` (verifikasi password ulang + konfirmasi tegas).
- Service anonimisasi dalam `prisma.$transaction`: menghapus/mengaburkan PII di `User`, `UserProfile`, `Notification`, namun **mempertahankan seluruh baris `Donation`, `ZakatTransaction`, `FinancialLedger`, dan `AuditLog`** dengan identitas personal yang diganti menjadi penanda anonim terstandar (kecuali jika user memiliki kewajiban aktif sebagai organizer berprogram aktif / pencairan `PENDING` yang harus diselesaikan lebih dulu).

## Di Luar Ruang Lingkup
- Menghapus record `Donation`, `ZakatTransaction`, `Withdrawal`, atau `FinancialLedger` (dilarang mutlak oleh `AGENTS.md` bagian E & H).

## Detail Spesifikasi
**Aturan Keamanan & Integritas Finansial**
- **Blokir penutupan akun** jika user adalah:
  - Satu-satunya `SUPER_ADMIN` aktif, atau
  - `OrganizerProfile` yang masih memiliki program berstatus `ACTIVE` / `PENDING` atau `Withdrawal` berstatus `PENDING` / `APPROVED`.
- Saat anonimisasi dieksekusi dalam `prisma.$transaction`:
  - `User`: `name = "Pengguna Terhapus"`, `email = "deleted-<cuid>@anonymized.local"`, `passwordHash = null`, `image = null`, `isActive = false`, `tokenVersion += 1`.
  - Hapus avatar di Cloudinary jika ada `imagePublicId`.
  - `UserProfile`: kosongkan `phone`, `address`, `bio`.
  - Pada `Donation` & `ZakatTransaction` milik user: anonimkan kolom kontak PII (`donorEmail = null`, `donorPhone = null`, `donorName = "Hamba Allah"` / `isAnonymous = true`) **tanpa mengubah `amount`, `status`, `orderId`, `paidAt`, `FinancialLedger`, maupun `collectedAmount` program**.
  - Catat tindakan ke `AuditLog` (`action: "USER_ACCOUNT_ANONYMIZED"`).

## File yang Akan Dibuat/Diubah
- `src/features/users/services/export-personal-data.ts`
- `src/features/users/services/anonymize-account.ts`
- `src/app/api/account/export-data/route.ts`
- `src/app/(user)/akun/profil/page.tsx`
- `src/components/account/privacy-actions-card.tsx`
- `tests/integration/account-pdp-privacy.test.ts`

## Acceptance Criteria
- [x] User dapat mengunduh salinan data pribadinya dengan aman (tanpa field `passwordHash`).
- [x] Anonimisasi akun tidak pernah menghapus atau mengubah nominal transaksi finansial maupun saldo `FinancialLedger` / `Program.collectedAmount`.
- [x] Organizer dengan program aktif atau pencairan pending dicegah menutup akun sebelum diselesaikan.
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
Pastikan `scripts/verify-finance.ts` tetap lulus 100% setelah ada akun yang dianonimkan.
