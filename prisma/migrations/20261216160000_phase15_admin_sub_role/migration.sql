-- Pemisahan hak akses admin granular (segregation of duties).
CREATE TYPE "AdminSubRole" AS ENUM ('SUPER_ADMIN', 'FINANCE', 'VERIFIER', 'MODERATOR');

ALTER TABLE "users"
    ADD COLUMN "admin_sub_role" "AdminSubRole";

UPDATE "users"
SET "admin_sub_role" = 'SUPER_ADMIN'
WHERE "role" = 'ADMIN' AND "admin_sub_role" IS NULL;

CREATE INDEX "users_role_admin_sub_role_idx" ON "users"("role", "admin_sub_role");
