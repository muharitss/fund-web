import Link from "next/link";
import type { ReactNode } from "react";
import { OrganizerType } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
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
            <nav
              aria-label="Navigasi organizer"
              className="flex flex-wrap items-center gap-1 border-b border-border-subtle px-4 py-2 text-xs font-semibold"
            >
              <Link
                href="/organizer"
                className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-ink-700 hover:bg-slate-100"
              >
                Ringkasan
              </Link>
              <Link
                href="/organizer/program"
                className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-ink-700 hover:bg-slate-100"
              >
                Program
              </Link>
              {canViewFinance && (
                <Link
                  href="/organizer/pencairan"
                  className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-ink-700 hover:bg-slate-100"
                >
                  Pencairan
                </Link>
              )}
              {canViewTeam && (
                <Link
                  href="/organizer/tim"
                  className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-ink-700 hover:bg-slate-100"
                >
                  Tim
                </Link>
              )}
              {access.isOwner && (
                <Link
                  href="/organizer/profil"
                  className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-ink-700 hover:bg-slate-100"
                >
                  Profil
                </Link>
              )}
            </nav>
          )}
        </div>
      }
    >
      {children}
    </MobileShell>
  );
}
