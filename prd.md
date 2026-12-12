# PRD — Fund & Zakat (Gambaran Umum)

> Dokumen ini adalah **ringkasan produk**. Detail teknis, business rules, API, ERD, dan acceptance criteria ada di `agents.md` dan `tasks/`.

## A. Overview

**Nama produk (sementara):** Fund & Zakat

**Latar belakang**
Minat masyarakat Muslim Indonesia untuk berdonasi, bersedekah, berwakaf, dan menunaikan zakat secara digital terus tumbuh. Platform umum belum fokus pada kebutuhan filantropi Islam, misalnya pemisahan dana zakat dan donasi, kalkulator zakat yang mudah, dan transparansi penyaluran.

**Permasalahan**
- Donatur sulit memastikan program terverifikasi dan dananya tersalurkan.
- Banyak orang belum paham cara menghitung dan menunaikan zakat.
- Proses donasi sering mewajibkan registrasi dan terasa rumit di ponsel.
- Lembaga kesulitan mengelola program, pencairan, dan laporan secara rapi.

**Solusi**
Platform web mobile-first untuk donasi dan zakat. Program diverifikasi. Pembayaran lewat Midtrans. Dana dicatat terpisah antara zakat dan donasi. Laporan penyaluran dipublikasikan. Tersedia AI Assistant khusus topik filantropi Islam.

**Visi**
Menjadi platform filantropi Islam yang terpercaya, transparan, dan mudah digunakan oleh siapa saja.

**Tujuan MVP**
- Donasi tanpa wajib login, selesai dalam beberapa langkah.
- Kalkulator dan pembayaran zakat yang mudah dipahami.
- Alur program dari pengajuan organizer sampai verifikasi admin.
- Pencatatan dana internal dan laporan penyaluran yang transparan.
- AI Assistant berbasis knowledge base.

**Target pengguna**
Donatur individu (terutama pengguna ponsel), muzakki, lembaga/organizer program sosial, relawan fundraiser, dan admin lembaga.

**Value proposition**
- Cepat: donasi tanpa akun, pengalaman seperti aplikasi native.
- Amanah: program terverifikasi, zakat dipisah dari donasi, ada audit trail.
- Transparan: progres dana, kabar terbaru, dan laporan penyaluran terbuka.
- Edukatif: kalkulator zakat dan AI Assistant seputar filantropi Islam.

## B. Scope

**Dalam scope MVP**
- Website publik: beranda, daftar & detail program, kabar/artikel, tentang kami, zakat.
- Donasi guest dan user login via Midtrans Snap.
- Kalkulator zakat (penghasilan, maal, fitrah) dan pembayaran zakat.
- Akun user: ringkasan donasi, riwayat, rekomendasi, profil.
- Organizer: profil, verifikasi, buat & kelola program, update, pengajuan pencairan.
- Fundraiser: pengajuan, referral link, tracking donasi (tanpa komisi).
- Admin dashboard: program, transaksi, zakat, user, pencairan, penyaluran, artikel, moderasi doa, knowledge base AI, pengaturan, audit log.
- AI Assistant berbasis knowledge base.
- Seed data demo lengkap dan konsisten.

**Non-goals (di luar MVP)**
- Aplikasi native Android/iOS (PWA hanya sebagai enhancement).
- Komisi/reward fundraiser.
- Integrasi bank real-time / auto-disbursement.
- Multi-bahasa.
- Crowdfunding non-filantropi (bisnis, investasi, pinjaman).
- Penerbitan fatwa atau penetapan nisab otomatis oleh AI.

**Indikator keberhasilan**
- Tingkat konversi halaman donasi → transaksi PAID.
- Waktu rata-rata menyelesaikan donasi.
- Persentase program aktif yang memiliki laporan penyaluran.
- Nol selisih antara total dana program dan transaksi PAID.
- Persentase pertanyaan AI yang terjawab dari knowledge base.

## C. User Roles

1. **Guest** — Pengunjung tanpa akun. Bisa melihat program, berdonasi, membayar zakat, membaca kabar, memakai AI Assistant.
2. **User/Donatur** — Pengguna terdaftar. Memiliki riwayat donasi & zakat, ringkasan, rekomendasi, profil.
3. **Organizer** — Lembaga/individu terverifikasi yang membuat dan mengelola program, update, laporan, dan pengajuan pencairan.
4. **Fundraiser** — Pengguna yang disetujui admin untuk mempromosikan program lewat referral link.
5. **Admin** — Pengelola platform: verifikasi, moderasi, keuangan, konten, dan pengaturan.

## D. Sitemap Ringkas

**Public**
- `/` Beranda
- `/program` Daftar program
- `/program/[slug]` Detail program
- `/donasi/[programId]` Pembayaran donasi
- `/donasi/status/[orderId]` Status transaksi
- `/zakat` Kalkulator & pembayaran zakat
- `/kabar` Daftar artikel
- `/kabar/[slug]` Detail artikel
- `/tentang` Tentang kami

**Auth**
- `/masuk`, `/daftar`, `/lupa-password`

**User**
- `/akun`, `/akun/riwayat`, `/akun/riwayat/[id]`, `/akun/profil`, `/akun/fundraiser`

**Organizer**
- `/organizer`, `/organizer/profil`, `/organizer/program`, `/organizer/program/baru`, `/organizer/program/[id]`, `/organizer/pencairan`

**Admin**
- `/admin` beserta sub-halaman: program, donasi, zakat, pengguna, organizer, fundraiser, pencairan, penyaluran, doa, artikel, knowledge-base, pengaturan, audit-log

## E. Daftar Fitur Utama

**Public**
- Hero carousel — menampilkan 4 program aktif terbaru.
- Daftar program — pencarian, filter kategori/status, sorting, pagination.
- Detail program — progres dana, kabar, donatur, doa, tombol donasi melayang.
- Kabar — artikel edukasi dan update lembaga.
- Sidebar kanan & bottom navigation — navigasi seperti aplikasi native.

**Donasi & Pembayaran**
- Form donasi — nominal cepat/custom, atas nama orang lain, pesan/doa, anonim.
- Guest donation — donasi tanpa login.
- Midtrans Snap — pembayaran aman dengan verifikasi webhook.
- Status & riwayat transaksi — pantau status pembayaran.

**Zakat**
- Kalkulator zakat — penghasilan, maal, fitrah dengan konfigurasi admin.
- Tunaikan zakat — pembayaran zakat terpisah dari donasi.

**User**
- Dashboard akun — ringkasan donasi (show/hide), statistik, riwayat, rekomendasi.
- Profil — kelola data diri.

**Organizer & Fundraiser**
- Verifikasi organizer — unggah dokumen identitas (privat).
- Manajemen program — draft, ajukan review, update, laporan, pencairan.
- Fundraiser — referral link unik dan statistik donasi teratribusi.

**Admin**
- Dashboard ringkasan — statistik platform.
- Verifikasi & moderasi — program, organizer, fundraiser, doa.
- Keuangan — transaksi, zakat, pencairan, penyaluran, ledger.
- Konten & pengaturan — artikel, knowledge base AI, site settings, audit log.

**AI Assistant**
- Chat filantropi Islam — menjawab berbasis knowledge base dengan domain terbatas.

## F. Tech Stack

| Area | Teknologi |
|---|---|
| Framework | Next.js (App Router), full-stack monorepo |
| Bahasa | TypeScript (strict) |
| Database | PostgreSQL |
| ORM | Prisma |
| Styling | Tailwind CSS |
| Icon | Lucide React |
| Image storage | Cloudinary |
| Payment | Midtrans (Snap + webhook) |
| Auth | Auth.js (atau alternatif kompatibel App Router) |
| AI | Provider abstraction (server-side) |
| User UI | Mobile-only, max-width 430px |
| Admin UI | Dashboard responsif desktop |

## G. Roadmap Ringkas

- **Phase 0 — Documentation:** analisis repo, prd.md, agents.md, tasks/, validasi.
- **Phase 1 — Foundation:** Next.js, Prisma, env, design system, mobile shell, auth.
- **Phase 2 — Public Website:** beranda, program, kabar, artikel, tentang, sidebar, bottom nav.
- **Phase 3 — Donation:** form, guest/user donation, Midtrans Snap, webhook, status, riwayat.
- **Phase 4 — Zakat:** kalkulator, konfigurasi nisab, transaksi & pembayaran zakat, riwayat.
- **Phase 5 — User Account:** dashboard, ringkasan, riwayat, rekomendasi, profil.
- **Phase 6 — Organizer & Fundraiser:** profil, program, verifikasi, referral, update.
- **Phase 7 — Admin:** dashboard, manajemen, keuangan, konten, settings, audit log.
- **Phase 8 — AI Assistant:** provider, retrieval, guardrails, chat UI, rate limit, testing.
- **Phase 9 — Seed & QA:** seed lengkap, unit, integration, e2e, security testing.
- **Phase 10 — Deployment:** env docs, production config, migrasi, payment production, monitoring, backup.

## H. Catatan Penting

- Dokumen ini **hanya ringkasan**. Detail teknis, business rules, API, ERD, dan acceptance criteria **tidak** ditulis di sini.
- Sumber kebenaran operasional:
  - `agents.md` — aturan arsitektur, standar kode, workflow agent.
  - `tasks/**/task-*.md` — spesifikasi kerja per task.
- Keputusan produk final (tabel Tech Stack, mobile-only user UI, 4 bottom nav, sidebar kanan, guest donation) tidak boleh diubah tanpa persetujuan pemilik produk.
- Aplikasi **tidak boleh** diklaim siap beroperasi secara finansial/legal sebelum integrasi, pengujian, verifikasi, dan persyaratan operasional selesai.