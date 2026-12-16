# Task: Notifikasi Transaksional & Broadcast Kabar Penyaluran

## Metadata
- Phase: 12
- Dependensi: phase-11/task-01, phase-12/task-04, phase-6/task-07, phase-7/task-06
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Menghubungkan siklus transaksi dan penyaluran program dengan pengiriman notifikasi otomatis kepada donatur/muzakki (bukti `PAID`, pengingat `PENDING`, dan pemberitahuan saat program yang pernah didonasi menerbitkan kabar terbaru atau laporan penyaluran).

## Ruang Lingkup
- Integrasi `EmailProvider` (dari `phase-11/task-01`) + abstraksi opsional `WhatsAppNotificationProvider` (mock/disabled bila tidak dikonfigurasi).
- Job/trigger saat webhook Midtrans mengubah status ke `PAID` → kirim email/notifikasi bukti transaksi.
- Cron/job ringan pengingat transaksi `PENDING` (mis. H-2 jam sebelum `expiresAt`, sekali kirim per order).
- Dispatch notifikasi in-app & email (menghormati `NotificationPreference`) kepada donatur `PAID` suatu program ketika `ProgramUpdate` atau `DistributionReport` dipublikasikan.

## Di Luar Ruang Lingkup
- Blast marketing promosi massal kepada pengguna yang tidak opt-in.

## Detail Spesifikasi
**Idempotensi & Keamanan**
- Tambahkan penanda/tabel `NotificationDispatchLog` atau kolom idempotency agar event yang sama (mis. webhook duplikat atau retry cron) **tidak pernah mengirim email/WA ganda**.
- Pengiriman email/WA dijalankan asinkron / non-blocking terhadap response webhook Midtrans sehingga webhook tetap cepat mengembalikan `200 OK` tanpa gagal hanya karena kendala SMTP.
- Jangan sertakan data sensitif penuh di log aplikasi.
- Untuk donatur guest yang memberi email saat checkout, hanya kirim notifikasi transaksional (bukti bayar / update program yang didonasi) jika tidak ada flag opt-out (sertakan link *unsubscribe* sederhana bertanda tangan HMAC untuk update program).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/notifications/whatsapp-provider.ts`
- `src/features/notifications/services/dispatch-transaction-receipt.ts`
- `src/features/notifications/services/dispatch-program-update.ts`
- `src/features/payments/services/process-payment-event.ts`
- `src/features/programs/services/create-update.ts`
- `src/features/distributions/services/publish-report.ts`
- `src/app/api/cron/pending-reminders/route.ts`
- `tests/integration/transactional-notifications.test.ts`

## Acceptance Criteria
- [ ] Webhook duplikat tidak mengirim notifikasi ganda.
- [ ] Kegagalan provider email/WA tidak menggagalkan proses settlement pembayaran Midtrans.
- [ ] User yang menonaktifkan `emailProgramUpdate` tidak dikirimi email kabar program.
- [ ] Endpoint cron terproteksi secret header (`CRON_SECRET` / timing-safe compare).
- [ ] Lint, typecheck, test terkait lulus.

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
Pastikan link berhenti berlangganan (*unsubscribe*) menggunakan token bertanda tangan HMAC tanpa memerlukan login.
