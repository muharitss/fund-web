import { Role } from "@prisma/client";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { requirePageRole } from "@/lib/auth/guards";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requirePageRole("/admin", Role.ADMIN);

  return (
    <AdminShell
      userName={user.name ?? user.email}
      adminSubRole={user.adminSubRole ?? null}
    >
      {children}
    </AdminShell>
  );
}
