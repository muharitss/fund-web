import type { Metadata } from "next";
import Link from "next/link";
import { FundraiserApplicationStatus } from "@prisma/client";
import { FundraiserReviewList } from "@/components/admin/fundraiser-review-list";
import { FundraiserCampaignModeration } from "@/components/admin/fundraiser-campaign-moderation";
import { listAdminPersonalCampaigns } from "@/features/fundraisers/services/personal-campaign";
import { listFundraiserApplications } from "@/features/fundraisers/services/review-application";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { fundraiserStatusFilterSchema } from "@/lib/validations/fundraiser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kelola Pengajuan Fundraiser",
};

const FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "Semua" },
  { value: FundraiserApplicationStatus.PENDING, label: "Menunggu Review" },
  { value: FundraiserApplicationStatus.APPROVED, label: "Disetujui" },
  { value: FundraiserApplicationStatus.REJECTED, label: "Ditolak" },
];

export default async function AdminFundraiserPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/fundraiser", "VERIFIER_MANAGE");
  const raw = await searchParams;
  const rawStatus = Array.isArray(raw.status) ? raw.status[0] : raw.status;
  const parsed = fundraiserStatusFilterSchema.safeParse(rawStatus);
  const activeStatus = parsed.success ? parsed.data : undefined;

  const [items, campaigns] = await Promise.all([
    listFundraiserApplications(activeStatus),
    listAdminPersonalCampaigns(),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink-900">
            Pengajuan Relawan Fundraiser
          </h2>
          <p className="text-xs text-ink-500">
            Tinjau motivasi calon relawan fundraiser untuk menyebarkan tautan program.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = (activeStatus ?? "") === opt.value;
            return (
              <Link
                key={opt.label}
                href={
                  opt.value
                    ? `/admin/fundraiser?status=${opt.value}`
                    : "/admin/fundraiser"
                }
                className={`inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold ${
                  active
                    ? "bg-primary text-white"
                    : "border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </Link>
            );
          })}
        </div>
      </div>

      <FundraiserReviewList items={items} />
      <FundraiserCampaignModeration items={campaigns} />
    </div>
  );
}
