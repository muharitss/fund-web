-- Tambah token_version untuk pencabutan sesi JWT secara instan saat ubah password / nonaktif akun.
ALTER TABLE "users" ADD COLUMN "token_version" INTEGER NOT NULL DEFAULT 0;

-- Hapus tabel auth NextAuth adapter yang tidak dipakai (aplikasi memakai strategi sesi JWT).
DROP TABLE IF EXISTS "accounts";
DROP TABLE IF EXISTS "sessions";
DROP TABLE IF EXISTS "verification_tokens";
