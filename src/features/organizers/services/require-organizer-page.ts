import "server-only";
import { Role, VerificationStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { requirePageUser, type CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export interface VerifiedOrganizerContext {
  user: CurrentUser;
  organizer: {
    id: string;
    name: string;
    verificationStatus: VerificationStatus;
  };
}

/**
 * Guard halaman dashboard/program organizer berbasis status DB terbaru.
 * Admin diarahkan ke `/admin/organizer` sesuai spesifikasi task-04.
 */
export async function requireVerifiedOrganizerPage(
  callbackUrl: string,
): Promise<VerifiedOrganizerContext> {
  const sessionUser = await requirePageUser(callbackUrl);
  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      role: true,
      name: true,
      email: true,
      isActive: true,
      organizerProfile: {
        select: {
          id: true,
          name: true,
          verificationStatus: true,
        },
      },
    },
  });

  if (!dbUser || !dbUser.isActive) {
    redirect(`/masuk?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  if (dbUser.role === Role.ADMIN) {
    redirect("/admin/organizer");
  }

  if (!dbUser.organizerProfile) {
    redirect("/organizer/daftar");
  }

  if (
    dbUser.role !== Role.ORGANIZER ||
    dbUser.organizerProfile.verificationStatus !== VerificationStatus.APPROVED
  ) {
    redirect("/organizer/profil");
  }

  return {
    user: {
      id: dbUser.id,
      role: dbUser.role,
      name: dbUser.name,
      email: dbUser.email,
    },
    organizer: dbUser.organizerProfile,
  };
}
