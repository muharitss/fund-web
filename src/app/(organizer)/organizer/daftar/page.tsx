import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OrganizerProfileForm } from "@/components/organizer/organizer-profile-form";
import { canApplyAsOrganizer } from "@/features/account/services/get-account-role-context";
import { getOrganizerProfileByUserId } from "@/features/organizers/services/organizer-profile";
import { requirePageUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Daftar Organizer",
};

export default async function DaftarOrganizerPage() {
  const user = await requirePageUser("/organizer/daftar");
  if (!canApplyAsOrganizer(user.role)) {
    redirect("/admin/organizer");
  }
  const existing = await getOrganizerProfileByUserId(user.id);
  if (existing) {
    redirect("/organizer/profil");
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <OrganizerProfileForm
        profile={null}
        redirectOnCreateTo="/organizer/profil"
      />
    </div>
  );
}
