# Task: Pengingat Haul Zakat & Sedekah Rutin (Tanpa Auto-Debit)

## Metadata
- Phase: 13
- Dependensi: phase-5/task-01, phase-12/task-05
- Estimasi: M
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Membantu user menjaga konsistensi ibadah finansial melalui fitur **Pengingat Terjadwal** untuk **Sedekah Rutin** (Subuh/Harian/Jumat Berkah/Bulanan) dan **Haul Zakat Maal Tahunan**, menggunakan notifikasi + deep-link checkout tanpa melanggar aturan larangan auto-debit.

## Ruang Lingkup
- Model `WorshipReminder` (`id`, `userId`, `type`: `SEDEKAH_ROUTINE` | `ZAKAT_HAUL`, `programId?`, `suggestedAmount?`, `frequency`: `DAILY` | `WEEKLY_FRIDAY` | `MONTHLY` | `YEARLY`, `nextRunAt`, `isActive`, `lastNotifiedAt`).
- Halaman pengelolaan pengingat di `/akun/pengingat` (mobile-only `max-w-[430px]`).
- Cron endpoint untuk mengirim notifikasi pengingat jatuh tempo (`Notification` + email bila preferensi aktif) dengan tautan cepat ke `/donasi/[programId]?amount=...` atau `/zakat`.

## Di Luar Ruang Lingkup
- Auto-debit rekening/kartu kredit/e-wallet otomatis tanpa persetujuan user tiap transaksi.

## Detail Spesifikasi
**Aturan Bisnis**
- Setiap pengingat murni bersifat *reminder* yang membuka halaman checkout pre-filled saat user mengetuk notifikasi (user tetap melakukan konfirmasi & pembayaran di Midtrans Snap).
- User dapat mengaktifkan, menjeda, mengubah nominal saran, atau menghapus pengingat miliknya.
- Job cron memproses pengingat dengan `nextRunAt <= now()` dan memperbarui `nextRunAt` berikutnya secara idempoten dalam transaksi agar satu jadwal tidak mengirim pengingat berulang di hari yang sama.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/validations/reminder.ts`
- `src/features/reminders/services/manage-reminders.ts`
- `src/features/reminders/services/process-due-reminders.ts`
- `src/app/(user)/akun/pengingat/page.tsx`
- `src/app/api/cron/reminders/route.ts`
- `tests/integration/worship-reminders.test.ts`

## Acceptance Criteria
- [x] User hanya dapat mengelola pengingat miliknya sendiri.
- [x] Tidak ada penarikan dana otomatis (hanya pengingat + deep-link pre-fill nominal).
- [x] Cron job idempoten dan memajukan `nextRunAt` sesuai frekuensi.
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
Saat pre-fill nominal via query param `?amount=...` di form donasi, tetap lakukan validasi batas `DONATION_MIN_AMOUNT` s.d. `DONATION_MAX_AMOUNT` dan jangan pernah melewatkan validasi server saat submit.
