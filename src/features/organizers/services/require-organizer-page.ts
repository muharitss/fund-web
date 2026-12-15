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
  const user = await requirePageUser(callbackUrl);
  const organizerProfile = await prisma.organizerProfile.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      name: true,
      verificationStatus: true,
    },
  });

  const verified = isVerifiedOrganizerUser(
    user.role,
    organizerProfile?.verificationStatus,
  );

  if (user.role === Role.ADMIN && !verified) {
    redirect("/admin/organizer");
  }

  if (!organizerProfile) {
    redirect("/organizer/daftar");
  }

  if (!verified) {
    redirect("/organizer/profil");
  }

  return {
    user,
    organizer: organizerProfile,
  };
}
