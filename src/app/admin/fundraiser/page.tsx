import type { Metadata } from "next";
import { FundraiserApplicationStatus } from "@prisma/client";
import { FilterBar } from "@/components/admin/filter-bar";
import { FundraiserCampaignModeration } from "@/components/admin/fundraiser-campaign-moderation";
import { FundraiserReviewList } from "@/components/admin/fundraiser-review-list";
import { UrlPagination } from "@/components/shared/url-pagination";
import { listAdminPersonalCampaigns } from "@/features/fundraisers/services/personal-campaign";
import { listFundraiserApplications } from "@/features/fundraisers/services/review-application";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { fundraiserStatusFilterSchema } from "@/lib/validations/fundraiser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kelola Pengajuan Fundraiser",
};

const FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "Semua Status" },
  { value: FundraiserApplicationStatus.PENDING, label: "Menunggu Review" },
  { value: FundraiserApplicationStatus.APPROVED, label: "Disetujui" },
  { value: FundraiserApplicationStatus.REJECTED, label: "Ditolak" },
];

function firstParam(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export default async function AdminFundraiserPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/fundraiser", "VERIFIER_MANAGE");
  const raw = await searchParams;
  const rawStatus = firstParam(raw.status);
  const parsed = fundraiserStatusFilterSchema.safeParse(rawStatus);
  const activeStatus = parsed.success ? parsed.data : undefined;
  const q = firstParam(raw.q)?.trim() || undefined;
  const appPage = Math.max(1, Number.parseInt(firstParam(raw.halaman) ?? "1", 10) || 1);
  const cq = firstParam(raw.cq)?.trim() || undefined;
  const campaignPage = Math.max(1, Number.parseInt(firstParam(raw.chalaman) ?? "1", 10) || 1);

  const [applications, campaigns] = await Promise.all([
    listFundraiserApplications({
      status: activeStatus,
      q,
      page: appPage,
      pageSize: 20,
    }),
    listAdminPersonalCampaigns({
      q: cq,
      page: campaignPage,
      pageSize: 20,
    }),
  ]);

  const appHiddenFields: Record<string, string> = {};
  if (cq) appHiddenFields.cq = cq;
  const appResetHref = cq
    ? `/admin/fundraiser?cq=${encodeURIComponent(cq)}`
    : "/admin/fundraiser";

  const campaignHiddenFields: Record<string, string> = {};
  if (activeStatus) campaignHiddenFields.status = activeStatus;
  if (q) campaignHiddenFields.q = q;
  const campaignResetParams = new URLSearchParams(campaignHiddenFields).toString();
  const campaignResetHref = campaignResetParams
    ? `/admin/fundraiser?${campaignResetParams}`
    : "/admin/fundraiser";

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-ink-900">
            Pengajuan Relawan Fundraiser ({applications.total})
          </h2>
          <p className="text-xs text-ink-500">
            Tinjau motivasi calon relawan fundraiser untuk menyebarkan tautan program.
          </p>
        </div>

        <FilterBar
          actionPath="/admin/fundraiser"
          searchName="q"
          searchValue={q}
          searchPlaceholder="Cari nama, email, atau motivasi..."
          hiddenFields={appHiddenFields}
          resetHref={appResetHref}
          selects={[
            {
              name: "status",
              label: "Status",
              value: activeStatus ?? "",
              options: FILTER_OPTIONS,
            },
          ]}
        />

        <FundraiserReviewList items={applications.items} />
        {applications.totalPages > 1 && (
          <UrlPagination
            page={applications.page}
            totalPages={applications.totalPages}
            paramName="halaman"
          />
        )}
      </div>

      <div className="space-y-3">
        <FilterBar
          actionPath="/admin/fundraiser"
          searchName="cq"
          searchValue={cq}
          searchPlaceholder="Cari kode, judul, relawan, atau program..."
          hiddenFields={campaignHiddenFields}
          resetHref={campaignResetHref}
        />

        <FundraiserCampaignModeration
          items={campaigns.items}
          total={campaigns.total}
        />
        {campaigns.totalPages > 1 && (
          <UrlPagination
            page={campaigns.page}
            totalPages={campaigns.totalPages}
            paramName="chalaman"
          />
        )}
      </div>
    </div>
  );
}
