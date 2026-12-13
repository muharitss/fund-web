# Konfigurasi Aset & Media (Cloudinary)

Dokumen ini menjelaskan struktur folder, aturan keamanan, optimasi gambar, dan kebijakan retensi aset untuk platform **Fund & Zakat**.

---

## 1. Struktur Folder Cloudinary

Seluruh folder terpusat di `src/lib/cloudinary/folders.ts` (`CLOUDINARY_FOLDERS`):

| Kategori | Folder Cloudinary | Tipe Delivery | Akses |
|---|---|---|---|
| Sampul Program | `fund-zakat/programs/<organizerId>` | `upload` (Publik) | URL HTTPS + `next/image` |
| Foto Kabar Program | `fund-zakat/updates/<programId>` | `upload` (Publik) | URL HTTPS + `next/image` |
| Sampul Artikel | `fund-zakat/articles` | `upload` (Publik) | URL HTTPS + `next/image` |
| Avatar Pengguna | `fund-zakat/avatars` | `upload` (Publik) | URL HTTPS + `next/image` |
| Logo / Branding Lembaga | `fund-zakat/branding` | `upload` (Publik) | URL HTTPS + `next/image` |
| Dokumen Verifikasi Organizer | `fund-zakat/private/verification/<profileId>` | **`authenticated`** (Privat) | Signed URL berumur pendek (30–300 detik) via `/api/organizer/documents/[id]` |
| Bukti Pencairan Dana | `fund-zakat/private/withdrawal-proofs` | **`authenticated`** (Privat) | Signed URL berumur pendek (120 detik) via `/api/admin/withdrawals/[id]/proof` |

---

## 2. Pengaturan Akun Cloudinary Production

1. **Kredensial server-only:** `CLOUDINARY_API_SECRET` dan `CLOUDINARY_API_KEY` hanya berada di server (`src/lib/cloudinary/client.ts` memakai `import "server-only"`).
2. **Tanpa preset unsigned untuk dokumen privat:** semua upload di aplikasi memakai signed upload (`signCloudinaryParams` SHA-1 di server). Preset unsigned tidak boleh dipakai untuk `private/verification` maupun `private/withdrawal-proofs`.
3. **Pembatasan format & ukuran di server (`src/lib/cloudinary/upload.ts`):**
   - Gambar publik: hanya `image/jpeg`, `image/png`, `image/webp` dengan pemeriksaan magic bytes (`detectImageMimeType`). Maksimal 2 MB (avatar), 1 MB (logo), 3 MB (artikel), dan sesuai batas program/update.
   - Dokumen privat: hanya `application/pdf`, `image/jpeg`, `image/png`, `image/webp` dengan magic bytes (`detectPdfMagicBytes` / `detectImageMimeType`), maksimal 5 MB.
4. **Pengaturan dashboard Cloudinary yang disarankan untuk akun production:**
   - Aktifkan **Strict Transformations** agar transformasi arbitrer dari URL luar ditolak kecuali transformasi resmi aplikasi.
   - Batasi format upload di Upload Settings akun (hanya `jpg`, `png`, `webp`, `pdf`).
   - Pastikan mode akses default untuk tipe `authenticated` memerlukan signature.

---

## 3. Optimasi Gambar & `next/image`

- **`next.config.ts` (`buildCloudinaryRemotePatterns`):** membatasi `images.remotePatterns` hanya ke host `res.cloudinary.com` dan path `/${CLOUDINARY_CLOUD_NAME}/image/upload/**` (atau `/*/image/upload/**` jika nama cloud belum diset saat build lokal).
- **Transformasi aman (`src/lib/cloudinary/transform.ts` & `src/components/shared/safe-image.tsx`):**
  - Gambar publik Cloudinary otomatis disisipkan transformasi `f_auto,q_auto,c_limit,w_<width>`.
  - Lebar gambar dikunci ke daftar preset `ALLOWED_IMAGE_WIDTHS` (`160, 320, 480, 640, 800, 1080, 1200`) melalui `snapCloudinaryWidth()`, mencegah penyalahgunaan transformasi tak terbatas dari parameter pengguna.
  - `SafeImage` menolak URL Cloudinary privat (`isPrivateCloudinaryAsset`) dan menggantinya dengan placeholder lokal.
- **Fallback lokal:** bila URL kosong, gagal dimuat, atau Cloudinary belum dikonfigurasi di dev/staging, `SafeImage` jatuh kembali ke `/images/placeholder-cover.svg`.

---

## 4. Keamanan Aset Privat

- Upload dokumen verifikasi dan bukti transfer selalu memakai `type: "authenticated"`.
- Akses baca hanya melalui endpoint server:
  - `GET /api/organizer/documents/[id]` (pemilik dokumen atau `ADMIN`, dicatat ke `AuditLog`).
  - `GET /api/admin/withdrawals/[id]/proof` (organizer pemilik program atau `ADMIN`, dicatat ke `AuditLog`).
- Signed URL berumur pendek (30–300 detik, default 120 detik) dengan header respons `Cache-Control: no-store`.
- Verifikasi otomatis diuji pada `tests/integration/private-asset-access.test.ts` dan `tests/integration/document-access.test.ts`.

---

## 5. Kebijakan Penghapusan & Retensi

| Jenis Aset | Saat Diganti | Saat Program/Artikel Diarsipkan | Retensi Jangka Panjang |
|---|---|---|---|
| Avatar Pengguna | Aset lama dihapus via `deleteCloudinaryAsset` | — | Dihapus bila akun dihapus |
| Sampul Program | Aset lama dihapus via `deleteCloudinaryAsset` | **Dipertahankan** untuk rekam transparansi | Dipertahankan |
| Bukti Transfer Pencairan | Aset lama (`authenticated`) dihapus setelah ganti | — | Dipertahankan untuk audit keuangan |
| Dokumen Verifikasi Identitas | Dihapus saat user menghapus dokumen sebelum review | — | **Menunggu keputusan resmi lembaga** terkait periode retensi dokumen identitas pasca-verifikasi / kepatuhan UU PDP |
