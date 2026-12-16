# Task: Tim Operator Lembaga Organizer (Co-Manager)

## Metadata
- Phase: 14
- Dependensi: phase-6/task-01, phase-6/task-04, phase-6/task-07
- Estimasi: L
- Status: [ ] Belum | [ ] Sedang dikerjakan | [x] Selesai

## Tujuan
Memungkinkan penyelenggara berbadan lembaga (`OrganizerType.INSTITUTION`) menambahkan operator pendamping (*co-manager*) dengan izin terbatas (mis. menulis kabar program atau mengelola program) tanpa berbagi password akun pemilik utama.

## Ruang Lingkup
- Model `OrganizerMember` (`id`, `organizerId`, `userId`, `memberRole`: `OWNER` | `PROGRAM_EDITOR` | `FINANCE_VIEWER`, `invitedById`, `status`: `INVITED` | `ACTIVE` | `REVOKED`, timestamps).
- Guard otorisasi organizer diperluas agar mendukung owner utama maupun anggota `ACTIVE` sesuai scope izinnya.
- Halaman manajemen tim di `/organizer/tim` (mobile-only `max-w-[430px]`).

## Di Luar Ruang Lingkup
- Anggota `PROGRAM_EDITOR` mengajukan atau mengubah rekening pencairan (`Withdrawal` tetap hanya boleh oleh pemilik utama lembaga).

## Detail Spesifikasi
**Aturan Keamanan & Hak Akses**
- Hanya organizer bertipe `INSTITUTION` yang sudah `APPROVED` yang dapat mengundang anggota tim (maks mis. 10 anggota aktif).
- Pengajuan `Withdrawal` dan perubahan data legalitas/profil inti tetap dibatasi khusus `OWNER` utama organizer.
- Anggota `PROGRAM_EDITOR` hanya dapat membuat/mengedit draft program & menulis `ProgramUpdate` untuk program milik lembaga tersebut.
- Semua perubahan keanggotaan tim dicatat di `AuditLog` dan mengirim `Notification` ke user yang diundang untuk menerima/menolak undangan.

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/lib/validations/organizer-member.ts`
- `src/features/organizers/services/organizer-members.ts`
- `src/features/organizers/services/require-organizer-page.ts`
- `src/app/(organizer)/organizer/tim/page.tsx`
- `tests/integration/organizer-team-rbac.test.ts`

## Acceptance Criteria
- [x] Operator `PROGRAM_EDITOR` tidak bisa mengajukan `Withdrawal` atau mengubah profil legal lembaga.
- [x] Organizer individu (`INDIVIDUAL`) tidak bisa menambah tim operator.
- [x] User yang sudah dicabut (`REVOKED`) langsung kehilangan akses ke portal organizer lembaga.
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
Pastikan seluruh endpoint dan Server Action di `src/features/programs/` dan `src/features/withdrawals/` mengecek peran anggota organizer secara konsisten.
