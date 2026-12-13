import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { MobileHeader } from "@/components/shared/mobile-header";
import { MobileShell } from "@/components/shared/mobile-shell";
import { isVerifiedOrganizerUser } from "@/features/organizers/services/organizer-profile";
import { requirePageUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export default async function OrganizerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requirePageUser("/organizer");
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      role: true,
      organizerProfile: { select: { verificationStatus: true } },
    },
  });

  const isVerifiedOrganizer = isVerifiedOrganizerUser(
    dbUser?.role,
    dbUser?.organizerProfile?.verificationStatus,
  );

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
          {isVerifiedOrganizer && (
            <nav
              aria-label="Navigasi organizer"
              className="flex items-center gap-1 border-b border-border-subtle px-4 py-2 text-xs font-semibold"
            >
              <Link
                href="/organizer"
                className="inline-flex min-h-9 items-center rounded-lg px-3 text-ink-700 hover:bg-slate-100"
              >
                Ringkasan
              </Link>
              <Link
                href="/organizer/program"
                className="inline-flex min-h-9 items-center rounded-lg px-3 text-ink-700 hover:bg-slate-100"
              >
                Program
              </Link>
              <Link
                href="/organizer/pencairan"
                className="inline-flex min-h-9 items-center rounded-lg px-3 text-ink-700 hover:bg-slate-100"
              >
                Pencairan
              </Link>
              <Link
                href="/organizer/profil"
                className="inline-flex min-h-9 items-center rounded-lg px-3 text-ink-700 hover:bg-slate-100"
              >
                Profil
              </Link>
            </nav>
          )}
        </div>
      }
    >
      {children}
    </MobileShell>
  );
}
