import Link from "next/link";
import type { ReactNode } from "react";
import { OrganizerType } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { OrganizerNav } from "@/components/organizer/organizer-nav";
import { MobileHeader } from "@/components/shared/mobile-header";
import { MobileShell } from "@/components/shared/mobile-shell";
import {
  hasOrganizerPermission,
  resolveOrganizerAccessForUser,
} from "@/features/organizers/services/organizer-members";
import { requirePageUser } from "@/lib/auth/guards";

export default async function OrganizerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requirePageUser("/organizer");
  const access = await resolveOrganizerAccessForUser(user.id);

  const canViewFinance = access
    ? hasOrganizerPermission(access.memberRole, "VIEW_FINANCE")
    : false;
  const canViewTeam = access?.organizerType === OrganizerType.INSTITUTION;

  return (
    <MobileShell
      hasBottomNav={false}
      header={
        <div className="bg-white">
          <MobileHeader
            title="Portal Organizer"
            left={
              <Link
                href="/akun"
                aria-label="Kembali ke Akun"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </Link>
            }
          />
          {access && (
            <OrganizerNav
              canViewFinance={canViewFinance}
              canViewTeam={canViewTeam}
              isOwner={access.isOwner}
            />
          )}
        </div>
      }
    >
      {children}
    </MobileShell>
  );
}
