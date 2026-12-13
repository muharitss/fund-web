# Mission & Product Specification — Fund & Zakat

> Dokumen ini merangkum misi, visi, peran pengguna, batasan produk, dan invarian arsitektural **Fund & Zakat** berdasarkan `prd.md`, `AGENTS.md`, dan implementasi codebase saat ini.

## 1. Ringkasan Produk & Visi

**Fund & Zakat** adalah platform web filantropi Islam (donasi, sedekah, wakaf, Al-Qur'an, dan zakat) yang menghubungkan donatur, muzakki, organizer program sosial, relawan fundraiser, dan admin lembaga.

- **Visi**: Menjadi platform filantropi Islam yang terpercaya, transparan, dan mudah digunakan oleh siapa saja.
- **Pendekatan Antarmuka**:
  - Area pengguna publik, autentikasi, akun, dan organizer dirancang **mobile-only** (`max-w-[430px]`) menyerupai aplikasi native.
  - Area admin (`/admin/*`) dirancang sebagai **dashboard responsif desktop**.

## 2. Permasalahan & Solusi

| Permasalahan | Solusi di Platform |
|---|---|
| Donatur sulit memastikan keabsahan program dan penyaluran dana | Verifikasi organizer & review program oleh admin; publikasi kabar terbaru dan laporan penyaluran (`DistributionReport`) |
| Penghitungan dan penunaian zakat terasa rumit | Kalkulator zakat penghasilan, maal, dan fitrah berbasis konfigurasi nisab admin (`ZakatCalculationConfig`) |
| Proses donasi mengharuskan login dan terasa berat di ponsel | Guest donation tanpa login dengan flow singkat melalui Midtrans Snap |
| Pencampuran dana donasi umum dan zakat | Pemisahan ketat model (`Donation` vs `ZakatTransaction`) dan buku besar (`FundType.DONATION` vs `FundType.ZAKAT` di `FinancialLedger`) |
| Minimnya edukasi terpandu terkait filantropi Islam dan alur aplikasi | AI Assistant berbasis knowledge base (`AIKnowledgeBase` & `AIFAQ`) dengan guardrails domain ketat |

## 3. Target Pengguna & Peran

Mengacu pada `Role` di `prisma/schema.prisma` (`USER`, `ORGANIZER`, `FUNDRAISER`, `ADMIN`) serta pengunjung anonim:

1. **Guest (Pengunjung Tanpa Akun)**
   - Menjelajah beranda, daftar/detail program, kabar/artikel, dan halaman tentang kami.
   - Melakukan donasi tanpa login dan menunaikan zakat via kalkulator zakat.
   - Menggunakan AI Assistant (dengan rate limit khusus guest).
2. **`USER` (Donatur / Muzakki Terdaftar)**
   - Mengakses dashboard akun (`/akun`): ringkasan total donasi/zakat (dengan opsi show/hide), statistik, pencarian riwayat transaksi, dan rekomendasi program.
   - Mengelola profil pribadi (`/akun/profil`) serta mengajukan diri menjadi fundraiser (`/akun/fundraiser`).
3. **`ORGANIZER` (Lembaga / Individu Terverifikasi)**
   - Melengkapi profil dan mengunggah dokumen verifikasi privat (`VerificationDocument`).
   - Membuat dan mengelola program (draft → pengajuan review → aktif), mempublikasikan update program, dan mengajukan pencairan dana (`Withdrawal`).
4. **`FUNDRAISER` (Relawan Promosi)**
   - Pengguna yang disetujui admin untuk membuat kode & link referral per program (`FundraiserReferral`) dan memantau atribusi donasi (`FundraiserAttribution`) **tanpa skema komisi/reward**.
5. **`ADMIN` (Pengelola Platform)**
   - Mengelola verifikasi organizer, review program, pengajuan fundraiser, moderasi doa donatur (`DonationPrayer`), transaksi donasi & zakat, pencairan dana, penyaluran & laporan, artikel, knowledge base AI & FAQ, pengaturan situs (`SiteSetting`), serta audit log (`AuditLog`).

## 4. Prinsip & Invarian Produk

1. **Pemisahan Dana Zakat & Donasi**: Zakat dan donasi dipisah pada skema transaksi, entri `FinancialLedger`, laporan penyaluran, dan riwayat pengguna.
2. **Integritas Finansial**:
   - Seluruh nominal rupiah memakai tipe `Decimal(15, 2)` (bukan float).
   - Catatan transaksi finansial bersifat immutable (koreksi melalui entri `ADJUSTMENT`/`REFUND_OUT` di `FinancialLedger`, bukan menghapus record).
   - Perubahan finansial wajib dijalankan dalam `prisma.$transaction`, mencatat `AuditLog` dan/atau `FinancialLedger`.
   - Total dana terkumpul program (`collectedAmount`) hanya dihitung dari transaksi berstatus `PAID` yang terverifikasi.
   - Status pembayaran tidak pernah diubah dari frontend; webhook Midtrans wajib verifikasi signature SHA-512 dan idempotency (`dedupeKey`).
   - Seluruh pencairan dana (`Withdrawal`) wajib melalui persetujuan admin (tidak ada auto-disbursement bank real-time).
3. **Batasan UX Mobile-Only & Navigasi**:
   - Container user `max-w-[430px]` tanpa horizontal overflow.
   - Bottom navigation **tepat 4 menu**: Beranda (`/`), Program (`/program`), Kabar (`/kabar`), Akun (`/akun`).
   - Sidebar pengguna berupa drawer dari kanan.
4. **Batasan AI Assistant**:
   - Domain terbatas pada zakat, sedekah, wakaf, Al-Qur'an, donasi, fundraising, pembayaran, program, penggunaan aplikasi, lembaga, penyaluran, dan kontak admin.
   - Jawaban hanya bersumber dari entri `AIKnowledgeBase` dan `AIFAQ` berstatus `PUBLISHED`.
   - AI dilarang mengakses data pribadi pengguna, mengeksekusi transaksi finansial, atau menerbitkan fatwa/penetapan nisab otomatis.

## 5. Ruang Lingkup MVP vs Non-Goals

### Dalam Scope MVP
- Website publik (`/`, `/program`, `/program/[slug]`, `/kabar`, `/kabar/[slug]`, `/tentang`, `/zakat`, `/donasi/[programId]`, `/donasi/status/[orderId]`, `/zakat/status/[orderId]`).
- Autentikasi (`/masuk`, `/daftar`, `/lupa-password`) dan area akun (`/akun/*`).
- Portal organizer (`/organizer/*`) dan fitur referral fundraiser (`/akun/fundraiser`, `/api/referrals/track`).
- Dashboard admin desktop (`/admin/*`).
- AI Assistant berbasis knowledge base (`POST /api/ai/chat`).
- Seed data demo terstruktur dan verifikasi invarian keuangan (`scripts/verify-finance.ts`).

### Non-Goals (Di Luar MVP)
- Aplikasi native Android/iOS.
- Komisi atau reward finansial bagi fundraiser.
- Integrasi perbankan real-time atau auto-disbursement.
- Dukungan multi-bahasa (seluruh UI dalam Bahasa Indonesia).
- Crowdfunding non-filantropi (bisnis, investasi, pinjaman).
- Penerbitan fatwa atau penetapan nisab otomatis oleh AI.

## 6. Indikator Keberhasilan

- Tingkat konversi halaman donasi hingga transaksi berstatus `PAID`.
- Kecepatan alur checkout donasi di perangkat mobile.
- Persentase program aktif yang memiliki laporan penyaluran (`DistributionReport`) terpublikasi.
- **Nol selisih** antara akumulasi `collectedAmount` program dengan jumlah transaksi `PAID` serta saldo buku besar (`verifyFinancialInvariants`).
- Rasio pertanyaan pengguna pada AI Assistant yang terjawab akurat dari knowledge base berstatus `PUBLISHED`.
