-- Hapus index non-unik duplikat pada users.email (sudah tercakup oleh unique index users_email_key).
DROP INDEX IF EXISTS "users_email_idx";
