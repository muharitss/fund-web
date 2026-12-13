# Task: Backup Strategy

## Metadata
- Phase: 10
- Dependensi: phase-10/task-03
- Estimasi: S
- Status: [ ] Belum | [x] Sedang dikerjakan | [ ] Selesai

## Tujuan
Strategi backup dan pemulihan data yang terdokumentasi dan teruji, dengan fokus pada data keuangan.

## Ruang Lingkup
- Kebijakan backup database dan aset.
- Prosedur restore dan latihan.
- Target RPO/RTO.

## Di Luar Ruang Lingkup
- Replikasi multi-region.

## Detail Spesifikasi
- **Database**: backup otomatis harian minimum oleh penyedia (dengan Point-in-Time Recovery bila tersedia) ditambah dump logis berkala (`pg_dump`) ke penyimpanan terenkripsi terpisah dari penyedia utama. Retensi (mis. harian 14 hari, mingguan 8 minggu, bulanan 12 bulan) ditetapkan lembaga dan dicatat.
- **Aset Cloudinary**: ekspor/backup berkala untuk aset penting dan dokumen privat sesuai kebijakan; dokumen identitas dienkripsi saat disimpan di luar layanan.
- **Enkripsi dan akses**: backup terenkripsi at-rest; akses dibatasi dan tercatat; kunci enkripsi tidak disimpan bersama backup.
- **RPO/RTO**: tetapkan target (mis. RPO ≤ 24 jam atau lebih ketat dengan PITR; RTO beberapa jam) berdasarkan kemampuan penyedia dan kebutuhan lembaga; jangan menjanjikan angka yang tidak bisa dipenuhi.
- **Restore drill**: sebelum go-live dan berkala (mis. per kuartal), pulihkan backup ke lingkungan terpisah, jalankan `db:verify-finance`, dan catat durasi serta temuan di `docs/backup-restore.md`. Backup yang belum pernah diuji tidak dianggap valid.
- **Pasca-restore**: rekonsiliasi dengan Midtrans untuk transaksi sejak titik pemulihan (webhook yang hilang), dan koreksi lewat mekanisme adjustment, bukan pengeditan manual.
- **Skenario**: kesalahan migrasi, penghapusan tidak sengaja, kerusakan penyedia, kompromi kredensial (rotasi secret, tinjau audit log).
- **Retensi data pribadi**: selaraskan dengan kebijakan privasi dan ketentuan perlindungan data pribadi yang berlaku; keputusan lembaga.
- Penanggung jawab dan kontak darurat tercantum di dokumen.

## File yang Akan Dibuat/Diubah
- `docs/backup-restore.md`
- `scripts/backup-db.sh` (opsional, tanpa kredensial hard-coded)
- Catatan hasil restore drill

## Acceptance Criteria
- [x] Kebijakan, retensi, RPO/RTO, dan skrip backup terdokumentasi (penanggung jawab kontak lembaga menunggu pengisian).
- [ ] Restore drill dijalankan dan hasilnya (nyata) dicatat, termasuk hasil `db:verify-finance` (belum dilakukan; dijadwalkan sebelum go-live).
- [x] Backup terenkripsi (`scripts/backup-db.sh` mendukung `AES-256-CBC` via `BACKUP_ENCRYPTION_PASSPHRASE`) dan aturan akses tertulis.
- [x] Prosedur pasca-restore (rekonsiliasi Midtrans) tertulis.
- [x] Lint, typecheck, dan `bash -n scripts/backup-db.sh` lulus.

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
Jangan klaim restore drill berhasil jika belum benar-benar dijalankan; tulis "belum dilakukan" dan jadwalkan.