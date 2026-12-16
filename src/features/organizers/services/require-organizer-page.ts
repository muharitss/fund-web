import "server-only";
import {
  OrganizerMemberRole,
  OrganizerType,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { redirect } from "next/navigation";
import { requirePageUser, type CurrentUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import {
  hasOrganizerPermission,
  resolveOrganizerAccessForUser,
  type OrganizerPermission,
} from "./organizer-members";
import { isVerifiedOrganizerUser } from "./organizer-profile";

export { isVerifiedOrganizerUser };

export interface VerifiedOrganizerContext {
  user: CurrentUser;
  organizer: {
    id: string;
    name: string;
    type: OrganizerType;
    verificationStatus: VerificationStatus;
  };
  memberRole: OrganizerMemberRole;
  isOwner: boolean;
}

/**
 * Guard halaman dashboard/program organizer berbasis status DB terbaru dan peran tim operator.
 * Admin tanpa profil organizer terverifikasi/keanggotaan diarahkan ke `/admin/organizer`.
 */
export async function requireVerifiedOrganizerPage(
  callbackUrl: string,
  requiredPermission?: OrganizerPermission,
): Promise<VerifiedOrganizerContext> {
  const user = await requirePageUser(callbackUrl);
  const access = await resolveOrganizerAccessForUser(user.id);

  if (access) {
    if (
      requiredPermission &&
      !hasOrganizerPermission(access.memberRole, requiredPermission)
    ) {
      redirect("/organizer");
    }

    return {
      user,
      organizer: {
        id: access.organizerId,
        name: access.organizerName,
        type: access.organizerType,
        verificationStatus: access.verificationStatus,
      },
      memberRole: access.memberRole,
      isOwner: access.isOwner,
    };
  }

  const organizerProfile = await prisma.organizerProfile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });

  if (user.role === Role.ADMIN) {
    redirect("/admin/organizer");
  }

  if (!organizerProfile) {
    redirect("/organizer/daftar");
  }

  redirect("/organizer/profil");
}
