# Task: Withdrawal (Pencairan)

## Metadata
- Phase: 7
- Dependensi: phase-7/task-02, phase-7/task-03, phase-6/task-04
- Estimasi: L
- Status: [x] Belum | [ ] Sedang dikerjakan | [ ] Selesai

## Tujuan
Organizer mengajukan pencairan dana program, admin menyetujui atau menolak, lalu mencatat transfer manual beserta bukti. Semua pencairan melalui approval dan tercatat di ledger.

## Ruang Lingkup
- Model `Withdrawal`.
- Pengajuan oleh organizer di `/organizer/pencairan`.
- Review admin di `/admin/pencairan`.
- Pencatatan transfer manual dan bukti transfer.
- Perhitungan saldo tersedia per program.

## Di Luar Ruang Lingkup
- Transfer otomatis ke bank (tidak ada integrasi bank real-time di MVP).
- Laporan penyaluran ke penerima manfaat (task-06).

## Detail Spesifikasi
**Enum**: `WithdrawalStatus { PENDING APPROVED REJECTED PAID CANCELLED }`.

**Withdrawal**
- `id`, `programId`, `organizerId`, `amount Decimal(15,2)`, `purpose` (min 20 karakter), `bankName`, `accountNumber`, `accountHolder`, `status`, `rejectionReason?`, `reviewedById?`, `reviewedAt?`, `paidAt?`, `transferReference?`, `proofUrl?`/`proofStorageKey?`, `isDemo`, timestamps.
- Nomor rekening disimpan sebagai data sensitif: tidak ditampilkan penuh di daftar (masking), tidak ditulis ke log, hanya terlihat oleh pemilik dan admin.

**Saldo tersedia program**
- `available = Σ ledger DONATION_IN program − Σ pencairan berstatus PENDING/APPROVED/PAID − Σ REFUND_OUT/ADJUSTMENT yang relevan`. Dihitung di satu service (`get-available-balance.ts`) dari ledger, bukan dari cache `collectedAmount`.
- Saldo ini adalah **saldo pencatatan internal**, bukan saldo rekening aktual; label UI harus menyatakannya.
- Dana zakat tidak ikut dihitung dalam saldo program donasi.

**Alur**
1. Organizer mengajukan: validasi `amount ≤ available` (dihitung ulang di server dalam transaction, dengan penguncian baris program/`SELECT ... FOR UPDATE` atau mekanisme setara agar dua pengajuan serentak tidak melampaui saldo). Hanya program milik organizer, status `ACTIVE` atau `COMPLETED`.
2. Admin menyetujui (`PENDING → APPROVED`) atau menolak (`PENDING → REJECTED`, alasan wajib).
3. Setelah transfer dilakukan di luar sistem, admin menandai `APPROVED → PAID` dengan `transferReference`, `paidAt`, dan unggah bukti transfer (privat).
4. Saat `PAID`: dalam `$transaction`, tulis ledger `WITHDRAWAL_OUT` (negatif), audit log, notifikasi organizer.
5. Organizer bisa `CANCELLED` selama `PENDING`.
6. Transisi lain ditolak; peta transisi di satu modul dan diuji.

**Pemisahan tugas**: admin yang menyetujui sebaiknya berbeda dari yang menandai `PAID` jika ada lebih dari satu admin (opsi konfigurasi; catat keputusan di laporan).

## File yang Akan Dibuat/Diubah
- `prisma/schema.prisma` + migrasi
- `src/features/withdrawals/services/{request-withdrawal.ts,review-withdrawal.ts,mark-paid.ts,get-available-balance.ts}`
- `src/features/withdrawals/withdrawal-status.ts`
- `src/app/(organizer)/organizer/pencairan/page.tsx`
- `src/app/admin/pencairan/page.tsx`, `src/app/admin/pencairan/[id]/page.tsx`
- `tests/unit/withdrawal-status.test.ts`, `tests/integration/withdrawal.test.ts` (saldo, balapan dua pengajuan, IDOR, transisi, ledger)

## Acceptance Criteria
- [ ] Pengajuan melebihi saldo tersedia ditolak di server.
- [ ] Dua pengajuan bersamaan tidak bisa melampaui saldo.
- [ ] Pencairan `PAID` menulis ledger `WITHDRAWAL_OUT` tepat sekali.
- [ ] Bukti transfer dan data rekening tidak publik.
- [ ] Organizer lain tidak bisa melihat atau membatalkan pencairan ini.
- [ ] UI menyatakan bahwa saldo adalah pencatatan internal.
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
- Aturan bisnis lembaga (potongan operasional, batas minimum, jadwal pencairan) belum ditentukan. Jangan mengarang; angkat sebagai pertanyaan ke pemilik produk.
- Unggah bukti butuh kredensial Cloudinary (tipe privat).