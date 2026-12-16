# Task: Pusat Notifikasi & Preferensi Kanal User

## Metadata
- Phase: 12
- Dependensi: phase-5/task-01, phase-5/task-05
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Mengembangkan fitur notifikasi yang saat ini baru berupa kartu ringkas di `/akun` menjadi **Pusat Notifikasi lengkap** (`/akun/notifikasi`) dengan filter, *mark as read*, badge unread, serta pengaturan preferensi notifikasi user.

## Ruang Lingkup
- Penambahan kolom `category` & `actionUrl?` pada model `Notification`, serta model `NotificationPreference`.
- Halaman `/akun/notifikasi` dengan filter kategori (*Semua*, *Transaksi*, *Kabar Program*, *Akun/Sistem*) dan tombol *"Tandai semua dibaca"*.
- API/Server Action untuk menandai satu/semua notifikasi sebagai terbaca.
- Pengaturan preferensi notifikasi di `/akun/profil` (in-app & email update program).

## Di Luar Ruang Lingkup
- Pengiriman email/WhatsApp eksternal (dikerjakan pada `phase-12/task-05`).

## Detail Spesifikasi
**Skema Data**
- Perluas `Notification`: tambah `category` (enum `TRANSACTION`, `PROGRAM_UPDATE`, `SYSTEM`, `REMINDER`), `actionUrl?` (relatif aman `/...`).
- Model `NotificationPreference`: `userId` unik, `emailReceipt Boolean @default(true)`, `emailProgramUpdate Boolean @default(true)`, `emailReminder Boolean @default(true)`, `whatsappOptIn Boolean @default(false)`.

**UI Mobile-Only**
- Di `NotificationsCard` pada `/akun`, tampilkan badge jumlah belum dibaca dan tautan *"Lihat semua"* ke `/akun/notifikasi`.
- Daftar notifikasi mendukung pagination, empty state, loading skeleton, dan klik notifikasi langsung menandai terbaca lalu mengarahkan ke `actionUrl` (divalidasi hanya path internal aman).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/notifications/services/notifications.ts`
- `src/features/notifications/services/preferences.ts`
- `src/features/notifications/actions/notification-actions.ts`
- `src/app/(user)/akun/notifikasi/page.tsx`
- `src/components/account/notifications-card.tsx`
- `src/app/(user)/akun/profil/page.tsx`
- `tests/integration/notifications-center.test.ts`

## Acceptance Criteria
- [x] User hanya dapat membaca/mengubah notifikasi dan preferensi miliknya sendiri.
- [x] `actionUrl` divalidasi agar tidak bisa menjadi open-redirect ke domain eksternal.
- [x] Tombol *"Tandai semua dibaca"* berfungsi akurat.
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
Perhatikan pemanggilan `createNotification` yang sudah ada di fitur lain agar tetap kompatibel dengan default `category`.
