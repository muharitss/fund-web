-- DropForeignKey
ALTER TABLE "programs" DROP CONSTRAINT "programs_organizer_id_fkey";

-- AddForeignKey
ALTER TABLE "programs" ADD CONSTRAINT "programs_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "organizer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
