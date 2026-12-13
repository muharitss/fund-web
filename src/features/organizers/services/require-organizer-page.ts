import "server-only";
import { Role, VerificationStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { requirePageUser, type CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { isVerifiedOrganizerUser } from "./organizer-profile";

export { isVerifiedOrganizerUser };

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
 * Admin tanpa profil organizer terverifikasi diarahkan ke `/admin/organizer` sesuai spesifikasi task-04.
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

  const verified = isVerifiedOrganizerUser(
    dbUser.role,
    dbUser.organizerProfile?.verificationStatus,
  );

  if (dbUser.role === Role.ADMIN && !verified) {
    redirect("/admin/organizer");
  }

  if (!dbUser.organizerProfile) {
    redirect("/organizer/daftar");
  }

  if (!verified) {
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
