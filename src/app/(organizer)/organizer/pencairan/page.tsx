import type { Metadata } from "next";
import { WithdrawalRequestView } from "@/components/organizer/withdrawal-request-view";
import { requireVerifiedOrganizerPage } from "@/features/organizers/services/require-organizer-page";
import { listOrganizerWithdrawalsData } from "@/features/withdrawals/services/list-withdrawals";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pencairan Dana | Organizer",
};

export default async function OrganizerWithdrawalPage() {
  const { organizer } = await requireVerifiedOrganizerPage("/organizer/pencairan");
  const data = await listOrganizerWithdrawalsData(organizer.id);

  return (
    <div className="px-4 py-4">
      <WithdrawalRequestView
        programs={data.programs}
        withdrawals={data.withdrawals}
      />
    </div>
  );
}
