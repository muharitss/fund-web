# Prosedur Migrasi Database Production — Fund & Zakat

Dokumen ini mengatur migrasi skema PostgreSQL yang aman, dapat diulang, dan tidak destruktif untuk staging maupun production.

---

## 1. Aturan Utama Migrasi

- Production **hanya** menggunakan `npm run db:deploy` (`npx prisma migrate deploy`).
- **DILARANG** menjalankan `prisma migrate dev`, `prisma migrate reset`, `prisma db push --force-reset`, atau mengedit tabel/record transaksi finansial secara manual di production.
- Pengaman tambahan: `npm run db:reset` menjalankan `scripts/safe-db-reset.ts`, yang **menolak berjalan** bila `NODE_ENV=production`, `APP_ENV=production`, atau host `DATABASE_URL` bukan database lokal.

---

## 2. Urutan Rilis Tanpa Downtime

1. **Backup database** terlebih dahulu (`docs/backup-restore.md`).
2. **Verifikasi sebelum migrasi** (bila migrasi menyentuh tabel keuangan):
   ```bash
   npm run db:verify-finance
   ```
3. **Terapkan migrasi:**
   ```bash
   npm run db:deploy
   ```
4. **Verifikasi pasca-migrasi:**
   ```bash
   npm run db:verify-finance
   ```
5. **Deploy aplikasi** versi baru (`vercel deploy --prod`).

### Pola Expand & Contract (Zero-Downtime)
- **Menambah kolom baru:** tambahkan sebagai nullable atau memiliki default terlebih dahulu (**expand**), deploy kode baru yang menulis & membaca kolom tersebut, lakukan backfill bila perlu, barulah tambahkan constraint `NOT NULL` pada rilis berikutnya (**contract**).
- **Menghapus kolom/tabel lama:** hentikan seluruh referensi di kode aplikasi lebih dulu, deploy aplikasi, baru hapus kolom non-finansial pada migrasi berikutnya.
- **Aturan review migrasi:** dilarang keras ada perintah `DROP TABLE` / `TRUNCATE` / `DELETE` pada tabel keuangan (`donations`, `zakat_transactions`, `payment_transactions`, `payment_webhook_events`, `financial_ledgers`, `withdrawals`, `distribution_reports`, `audit_logs`).

---

## 3. Bootstrap Data Awal Production (`scripts/bootstrap-production.ts`)

Berbeda dari `npm run db:seed` (yang berisi data demo dan ditolak di production), `npm run bootstrap:prod` bersifat **idempotent** dan **tidak membuat data demo**:

```bash
BOOTSTRAP_ADMIN_EMAIL="admin@lembaga.example.org" npm run bootstrap:prod
```

Yang dilakukan skrip:
1. Jika `BOOTSTRAP_ADMIN_EMAIL` diisi dan akun belum ada → membuat user `Role.ADMIN` dengan kata sandi acak kuat yang dicetak **sekali** di terminal (wajib segera diganti saat login pertama). Jika user sudah ada, kata sandi tidak disentuh.
2. Melakukan upsert kategori program dasar (`al-quran`, `sedekah`, `wakaf`, `zakat`) dan kategori artikel dasar.
3. Memastikan kunci `SiteSetting` tersedia dengan nilai kosong/netral (`org.name: ""`, `legal.items: []`, dll.) tanpa menimpa pengaturan yang sudah diisi admin dan tanpa nomor legalitas fiktif.
4. **Tidak membuat** `ZakatCalculationConfig` bawaan: admin wajib mengisi harga emas & aturan nisab dari sumber resmi lembaga di `/admin/zakat/konfigurasi` sebelum kalkulator zakat diaktifkan.

---

## 4. Prosedur Rollback

Karena migrasi Prisma bersifat maju (*forward-only*):
1. Jika rilis aplikasi gagal **tanpa** kerusakan data migrasi → rollback deployment aplikasi di Vercel (`vercel rollback`).
2. Jika migrasi merusak struktur/data → **hentikan trafik tulis / aktifkan mode pemeliharaan**, lalu:
   - Opsi A (disarankan bila ada perubahan skema berbahaya): **Restore dari backup pra-migrasi** (lihat `docs/backup-restore.md`).
   - Opsi B: Buat migrasi baru korektif (*forward fix*) dan uji di staging terlebih dahulu.
3. **Wewenang keputusan rollback:** Lead Engineer bersama Pemilik Produk / Admin Utama Lembaga.

---

## 5. Catatan Uji Prosedur

- **Uji otomatis:** Idempotensi bootstrap, ketiadaan data demo, serta guard `safe-db-reset` lulus di `tests/integration/bootstrap.test.ts`.
- **Uji langsung di database staging terpisah:** Belum dijalankan terpisah dari uji migrasi lokal/test suite. Jalankan `npm run db:deploy` → `npm run bootstrap:prod` → `npm run db:verify-finance` pada database staging sebelum switch production live.
