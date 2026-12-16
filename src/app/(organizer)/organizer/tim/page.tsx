import type { Metadata } from "next";
import Link from "next/link";
import { OrganizerType } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { OrganizerTeamManager } from "@/components/organizer/organizer-team-manager";
import { getOrganizerTeamPageData } from "@/features/organizers/services/organizer-members";
import { requirePageUser } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tim Operator Lembaga | Organizer",
};

export default async function OrganizerTeamPage() {
  const user = await requirePageUser("/organizer/tim");
  const { access, pendingInvitations, members } =
    await getOrganizerTeamPageData(user.id);

  if (!access && pendingInvitations.length === 0) {
    redirect("/organizer");
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href={access ? "/organizer" : "/akun"}
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{access ? "Kembali ke Ringkasan" : "Kembali ke Akun"}</span>
      </Link>

      <OrganizerTeamManager
        organizerName={access?.organizerName}
        organizerType={access?.organizerType}
        isOwner={access?.isOwner ?? false}
        canManageTeam={
          Boolean(access?.isOwner) &&
          access?.organizerType === OrganizerType.INSTITUTION
        }
        pendingInvitations={pendingInvitations}
        members={members}
      />
    </div>
  );
}
