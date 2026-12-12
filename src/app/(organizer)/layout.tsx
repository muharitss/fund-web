import { Role } from "@prisma/client";
import type { ReactNode } from "react";
import { MobileHeader } from "@/components/shared/mobile-header";
import { MobileShell } from "@/components/shared/mobile-shell";
import { requirePageRole } from "@/lib/auth/guards";

export default async function OrganizerLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requirePageRole("/organizer", Role.ORGANIZER, Role.ADMIN);

  return (
    <MobileShell header={<MobileHeader title="Portal Organizer" />}>
      {children}
    </MobileShell>
  );
}
