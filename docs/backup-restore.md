# Strategi Backup & Pemulihan Data — Fund & Zakat

Dokumen ini menetapkan kebijakan backup, enkripsi, target RPO/RTO, prosedur restore, dan rekonsiliasi pasca-restore dengan fokus utama pada integritas data keuangan.

---

## 1. Kebijakan Backup Database & Aset

### A. Database PostgreSQL
1. **Backup otomatis penyedia (Neon / PostgreSQL managed):**
   - Aktifkan snapshot harian dan **Point-in-Time Recovery (PITR)** sesuai paket penyedia database production.
2. **Backup logis independen (`scripts/backup-db.sh`):**
   - Jalankan `pg_dump --format=custom` secara berkala (minimal harian/mingguan) dan unggah hasil terenkripsi ke object storage terpisah dari penyedia database utama (mis. S3 / Cloudflare R2).
   - Skrip tidak menyimpan kredensial hard-coded; seluruh koneksi dan passphrase dibaca lewat environment variable.
3. **Usulan Retensi Backup (menunggu penetapan resmi lembaga):**
   - Harian: **14 hari**
   - Mingguan: **8 minggu**
   - Bulanan: **12 bulan** (untuk rekonsiliasi laporan keuangan tahunan lembaga)

### B. Aset Media & Dokumen Privat (Cloudinary)
- Ekspor berkala metadata aset publik dan arsipkan aset penting (bukti penyaluran, bukti transfer pencairan).
- Dokumen identitas verifikasi organizer (`fund-zakat/private/verification`) dan bukti transfer (`fund-zakat/private/withdrawal-proofs`) bersifat privat; bila diekspor ke penyimpanan cadangan di luar Cloudinary, **wajib dienkripsi** sebelum disimpan dan mengikuti kebijakan retensi UU PDP serta keputusan lembaga.

---

## 2. Enkripsi, Kontrol Akses, & Target RPO/RTO

- **Enkripsi at-rest:** Backup penyedia dan dump terenkripsi (`AES-256-CBC + PBKDF2`) diwajibkan. Kunci enkripsi (`BACKUP_ENCRYPTION_PASSPHRASE`) disimpan di secret manager terpisah, **bukan** di bucket yang sama dengan file backup.
- **Kontrol akses:** Hanya Lead Engineer dan penanggung jawab infrastruktur berwenang yang memiliki akses baca/tulis bucket backup; seluruh akses restore dicatat.
- **Target RPO & RTO realistis:**
  - **RPO (Recovery Point Objective):** ≤ 24 jam (dengan dump harian), atau ≤ 5–15 menit bila PITR penyedia diaktifkan di paket production.
  - **RTO (Recovery Time Objective):** **2–4 jam** untuk pemulihan database terpisah, verifikasi invarian keuangan, dan rekonsiliasi transaksi Midtrans.
  - *Catatan:* Jangan menjanjikan RPO < 1 jam apabila PITR penyedia belum aktif pada paket yang dipilih.

---

## 3. Prosedur Restore & Verifikasi Keuangan

1. **Hentikan penulisan baru** ke aplikasi atau arahkan trafik ke mode pemeliharaan.
2. **Dekripsi backup** (jika terenkripsi `.enc`):
   ```bash
   sha256sum -c fund_zakat_YYYYMMDDTHHMMSSZ.dump.enc.sha256
   openssl enc -d -aes-256-cbc -pbkdf2 -in fund_zakat_YYYYMMDDTHHMMSSZ.dump.enc -out restore.dump
   ```
3. **Pulihkan ke instance database baru / target terpisah** (jangan langsung menimpa database live sebelum verifikasi):
   ```bash
   pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$TARGET_DATABASE_URL" restore.dump
   ```
4. **Jalankan verifikasi invarian keuangan wajib:**
   ```bash
   DATABASE_URL="$TARGET_DATABASE_URL" npm run db:verify-finance
   ```
   Seluruh 10 invarian keuangan **harus lulus** sebelum trafik dibuka kembali.
5. **Pasca-Restore — Rekonsiliasi Midtrans:**
   - Setiap transaksi `PENDING` sejak titik waktu (*timestamp*) backup hingga waktu pemulihan mungkin telah dibayar di Midtrans namun webhook-nya hilang saat restore.
   - Jalankan job rekonsiliasi (`POST /api/cron/reconcile-pending` atau `reconcileTransaction` untuk seluruh order periode jeda) dan cocokkan dengan laporan settlement Midtrans.
   - Jika ditemukan selisih pencatatan, lakukan koreksi melalui mekanisme **adjustment ledger** resmi, **bukan** mengedit atau menghapus record transaksi secara manual.

---

## 4. Skenario Pemulihan Insiden

| Skenario | Tindakan |
|---|---|
| Kesalahan migrasi skema | Bekukan trafik tulis → restore ke titik pra-migrasi (PITR / dump pra-rilis) → `db:verify-finance` → perbaiki migrasi di staging. |
| Penghapusan data tidak sengaja | Restore ke database sementara → ekstrak/verifikasi atau pulihkan ke titik sebelum penghapusan → rekonsiliasi Midtrans. |
| Gangguan penyedia DB utama | Pulihkan backup logis terenkripsi terakhir ke instance PostgreSQL cadangan → perbarui `DATABASE_URL` → jalankan `db:verify-finance` + rekonsiliasi. |
| Kompromi kredensial | Rotasi segera seluruh secret (`AUTH_SECRET`, `DATABASE_URL`, `MIDTRANS_SERVER_KEY`, `CLOUDINARY_API_SECRET`, `CRON_SECRET`) → tinjau `AuditLog` & `payment_webhook_events` untuk aktivitas mencurigakan. |

---

## 5. Retensi Data Pribadi & Penanggung Jawab

- **Retensi data pribadi:** Selaraskan penghapusan/anonimisasi data pribadi donor dan dokumen KTP organizer dengan kebijakan privasi lembaga dan ketentuan UU Pelindungan Data Pribadi (UU PDP), sambil tetap menjaga integritas nominal transaksi keuangan (`FinancialLedger` & `AuditLog`).
- **Penanggung jawab & kontak darurat (diisi oleh lembaga sebelum go-live):**
  - **Pemilik Produk / Keputusan Bisnis:** *(Belum ditetapkan — isi nama & kontak)*
  - **Lead Engineer / Infrastruktur:** *(Belum ditetapkan — isi nama & kontak)*
  - **Admin Keuangan / Rekonsiliasi:** *(Belum ditetapkan — isi nama & kontak)*

---

## 6. Log Restore Drill

> **Status Restore Drill:** **Belum dilakukan.**
>
> Sesuai aturan kehati-hatian, backup yang belum pernah diuji restore dianggap **belum tervalidasi**. Jadwalkan restore drill pertama di lingkungan staging terpisah (termasuk menjalankan `npm run db:verify-finance` dan mencatat durasi aktual RTO) **sebelum go-live production**, dan ulangi minimal per kuartal.
>
> | Tanggal Drill | Lingkungan | Durasi Restore | Hasil `db:verify-finance` | Temuan |
> |---|---|---|---|---|
> | *Belum dilakukan* | Staging terpisah | — | — | Jadwalkan sebelum go-live |
