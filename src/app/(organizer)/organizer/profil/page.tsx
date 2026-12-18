import type { Metadata } from "next";
import Link from "next/link";
import { VerificationDocumentType, VerificationStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { CheckCircle2, PlusCircle } from "lucide-react";
import { OrganizerProfileForm } from "@/components/organizer/organizer-profile-form";
import { VerificationDocumentsCard } from "@/components/organizer/verification-documents-card";
import { Card } from "@/components/ui/card";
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
  const hasIdCard = profile.documents.some(
    (doc) => doc.docType === VerificationDocumentType.ID_CARD,
  );
  const prioritizeDocuments =
    profile.verificationStatus === VerificationStatus.DRAFT && !hasIdCard;
  const onboardingSteps = [
    { label: "Data Profil", done: true },
    { label: "Dokumen Privat", done: hasIdCard },
    {
      label: "Ajukan Verifikasi",
      done: profile.verificationStatus === VerificationStatus.SUBMITTED,
    },
  ];

  const profileForm = <OrganizerProfileForm profile={profile} />;
  const documentsCard = (
    <VerificationDocumentsCard
      documents={profile.documents}
      verificationStatus={profile.verificationStatus}
      canUploadDocuments={canUploadDocuments}
      canRenewDocuments={canRenewDocuments}
      renewalCutoffMs={renewalCutoffMs}
    />
  );

  return (
    <div className="space-y-4 px-4 py-4">
      {profile.verificationStatus !== VerificationStatus.APPROVED && (
        <Card className="space-y-2.5 p-3.5">
          <p className="text-xs font-bold text-ink-900">
            Alur Verifikasi Organizer
          </p>
          <ol className="grid grid-cols-3 gap-2">
            {onboardingSteps.map((step, idx) => (
              <li
                key={step.label}
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold ${
                  step.done
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-border-subtle bg-secondary text-ink-600"
                }`}
              >
                {step.done ? (
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-ink-700">
                    {idx + 1}
                  </span>
                )}
                <span className="truncate">{step.label}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {isVerifiedOrganizerUser(user.role, profile.verificationStatus) && (
        <Link
          href="/organizer/program/baru"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>Buat Program Baru</span>
        </Link>
      )}

      {prioritizeDocuments ? (
        <>
          {documentsCard}
          {profileForm}
        </>
      ) : (
        <>
          {profileForm}
          {documentsCard}
        </>
      )}
    </div>
  );
}
