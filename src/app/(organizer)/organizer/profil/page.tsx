import type { Metadata } from "next";
import Link from "next/link";
import { VerificationStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { PlusCircle } from "lucide-react";
import { OrganizerProfileForm } from "@/components/organizer/organizer-profile-form";
import { VerificationDocumentsCard } from "@/components/organizer/verification-documents-card";
import {
  DOCUMENT_RENEWAL_WINDOW_MS,
  getOrganizerProfileByUserId,
  isDocumentRenewalEligible,
  isVerifiedOrganizerUser,
} from "@/features/organizers/services/organizer-profile";
import { requirePageUser } from "@/lib/auth/guards";
import { isCloudinaryConfigured } from "@/lib/cloudinary/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profil Organizer",
};

export default async function OrganizerProfilPage() {
  const user = await requirePageUser("/organizer/profil");
  const profile = await getOrganizerProfileByUserId(user.id);
  if (!profile) {
    redirect("/organizer/daftar");
  }

  const canUploadDocuments = isCloudinaryConfigured();
  const now = new Date();
  const renewalCutoffMs = now.getTime() + DOCUMENT_RENEWAL_WINDOW_MS;
  const canRenewDocuments =
    profile.verificationStatus === VerificationStatus.APPROVED &&
    profile.documents.some((doc) => isDocumentRenewalEligible(doc.expiresAt, now));

  return (
    <div className="space-y-4 px-4 py-4">
      {isVerifiedOrganizerUser(user.role, profile.verificationStatus) && (
        <Link
          href="/organizer/program/baru"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>Buat Program Baru</span>
        </Link>
      )}

      <OrganizerProfileForm profile={profile} />

      <VerificationDocumentsCard
        documents={profile.documents}
        verificationStatus={profile.verificationStatus}
        canUploadDocuments={canUploadDocuments}
        canRenewDocuments={canRenewDocuments}
        renewalCutoffMs={renewalCutoffMs}
      />
    </div>
  );
}
