import type { Metadata } from "next";
import { LpjSubmissionForm } from "@/components/organizer/lpj-submission-form";
import { WithdrawalRequestView } from "@/components/organizer/withdrawal-request-view";
import { listOrganizerLpjSubmissions } from "@/features/distributions/services/organizer-lpj";
import { requireVerifiedOrganizerPage } from "@/features/organizers/services/require-organizer-page";
import { listOrganizerWithdrawalsData } from "@/features/withdrawals/services/list-withdrawals";
import { isCloudinaryConfigured } from "@/lib/cloudinary/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pencairan Dana | Organizer",
};

export default async function OrganizerWithdrawalPage() {
  const { organizer, isOwner } = await requireVerifiedOrganizerPage(
    "/organizer/pencairan",
    "VIEW_FINANCE",
  );
  const [data, lpjSubmissions] = await Promise.all([
    listOrganizerWithdrawalsData(organizer.id),
    listOrganizerLpjSubmissions(organizer.id),
  ]);

  return (
    <div className="space-y-5 px-4 py-4">
      <WithdrawalRequestView
        programs={data.programs}
        withdrawals={data.withdrawals}
        readOnly={!isOwner}
      />
      <LpjSubmissionForm
        withdrawals={data.withdrawals}
        submissions={lpjSubmissions}
        canUploadImages={isCloudinaryConfigured()}
        readOnly={!isOwner}
      />
    </div>
  );
}
