-- Tim operator lembaga organizer (co-manager).
CREATE TYPE "OrganizerMemberRole" AS ENUM (
    'OWNER',
    'PROGRAM_EDITOR',
    'FINANCE_VIEWER'
);

CREATE TYPE "OrganizerMemberStatus" AS ENUM (
    'INVITED',
    'ACTIVE',
    'REVOKED'
);

CREATE TABLE "organizer_members" (
    "id" TEXT NOT NULL,
    "organizer_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "member_role" "OrganizerMemberRole" NOT NULL,
    "invited_by_id" TEXT NOT NULL,
    "status" "OrganizerMemberStatus" NOT NULL DEFAULT 'INVITED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizer_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "organizer_members_organizer_id_user_id_key" ON "organizer_members"("organizer_id", "user_id");
CREATE INDEX "organizer_members_user_id_status_idx" ON "organizer_members"("user_id", "status");
CREATE INDEX "organizer_members_organizer_id_status_idx" ON "organizer_members"("organizer_id", "status");

ALTER TABLE "organizer_members"
    ADD CONSTRAINT "organizer_members_organizer_id_fkey"
    FOREIGN KEY ("organizer_id") REFERENCES "organizer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "organizer_members"
    ADD CONSTRAINT "organizer_members_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "organizer_members"
    ADD CONSTRAINT "organizer_members_invited_by_id_fkey"
    FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
