import type { Metadata } from "next";
import Link from "next/link";
import { FundraiserApplicationStatus } from "@prisma/client";
import { FilterBar } from "@/components/admin/filter-bar";
import { FundraiserCampaignModeration } from "@/components/admin/fundraiser-campaign-moderation";
import { FundraiserReviewList } from "@/components/admin/fundraiser-review-list";
import { PageHeader } from "@/components/admin/page-header";
import { UrlPagination } from "@/components/shared/url-pagination";
import { listAdminPersonalCampaigns } from "@/features/fundraisers/services/personal-campaign";
import { listFundraiserApplications } from "@/features/fundraisers/services/review-application";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { cn } from "@/lib/utils/cn";
import { fundraiserStatusFilterSchema } from "@/lib/validations/fundraiser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kelola Pengajuan Fundraiser",
};

const STATUS_PILLS: Array<{
  value?: FundraiserApplicationStatus;
  label: string;
}> = [
  { value: undefined, label: "Semua" },
  { value: FundraiserApplicationStatus.PENDING, label: "Menunggu Review" },
  { value: FundraiserApplicationStatus.APPROVED, label: "Disetujui" },
  { value: FundraiserApplicationStatus.REJECTED, label: "Ditolak" },
];

function firstParam(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

function buildAppHref(
  status: FundraiserApplicationStatus | undefined,
  q: string | undefined,
): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/fundraiser?${qs}` : "/admin/fundraiser";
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
  const appPage = Math.max(
    1,
    Number.parseInt(firstParam(raw.halaman) ?? "1", 10) || 1,
  );
  const cq = firstParam(raw.cq)?.trim() || undefined;
  const campaignPage = Math.max(
    1,
    Number.parseInt(firstParam(raw.chalaman) ?? "1", 10) || 1,
  );
  const rawTab = firstParam(raw.tab);
  const activeTab: "pengajuan" | "kampanye" =
    rawTab === "kampanye" ||
    (!rawTab && Boolean(cq || firstParam(raw.chalaman)))
      ? "kampanye"
      : "pengajuan";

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
  if (activeStatus) appHiddenFields.status = activeStatus;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fundraiser"
        description="Tinjau pengajuan relawan fundraiser dan moderasi tautan kampanye personal."
      />

      <nav
        aria-label="Kategori pengelolaan fundraiser"
        className="flex items-center gap-6 border-b border-border-subtle"
      >
        <Link
          href="/admin/fundraiser"
          aria-current={activeTab === "pengajuan" ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 items-center gap-2 border-b-2 pb-2.5 text-sm transition-colors",
            activeTab === "pengajuan"
              ? "border-primary font-semibold text-ink-900"
              : "border-transparent font-medium text-ink-500 hover:text-ink-900",
          )}
        >
          <span>Pengajuan Relawan</span>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-semibold",
              activeTab === "pengajuan"
                ? "bg-primary-soft text-primary-hover"
                : "bg-slate-100 text-ink-500",
            )}
          >
            {applications.total}
          </span>
        </Link>

        <Link
          href="/admin/fundraiser?tab=kampanye"
          aria-current={activeTab === "kampanye" ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 items-center gap-2 border-b-2 pb-2.5 text-sm transition-colors",
            activeTab === "kampanye"
              ? "border-primary font-semibold text-ink-900"
              : "border-transparent font-medium text-ink-500 hover:text-ink-900",
          )}
        >
          <span>Kampanye Personal</span>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-semibold",
              activeTab === "kampanye"
                ? "bg-primary-soft text-primary-hover"
                : "bg-slate-100 text-ink-500",
            )}
          >
            {campaigns.total}
          </span>
        </Link>
      </nav>

      {activeTab === "pengajuan" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Filter status pengajuan"
              className="flex flex-wrap items-center gap-1.5"
            >
              {STATUS_PILLS.map((pill) => {
                const isActive = activeStatus === pill.value;
                return (
                  <Link
                    key={pill.label}
                    href={buildAppHref(pill.value, q)}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                      isActive
                        ? "border-ink-900 bg-ink-900 text-white"
                        : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
                    )}
                  >
                    {pill.label}
                  </Link>
                );
              })}
            </div>
            <p className="text-xs text-ink-500">
              {applications.total} pengajuan
            </p>
          </div>

          <FilterBar
            actionPath="/admin/fundraiser"
            searchName="q"
            searchValue={q}
            searchPlaceholder="Cari nama, email, atau motivasi..."
            hiddenFields={appHiddenFields}
            resetHref={q ? buildAppHref(activeStatus, undefined) : undefined}
          />

          <FundraiserReviewList
            items={applications.items}
            hasFilter={Boolean(q || activeStatus)}
            resetHref="/admin/fundraiser"
          />

          {applications.totalPages > 1 && (
            <UrlPagination
              page={applications.page}
              totalPages={applications.totalPages}
              paramName="halaman"
            />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-ink-500">
              Nonaktifkan kampanye personal jika terdapat narasi ajakan yang tidak sesuai ketentuan.
            </p>
            <p className="shrink-0 text-xs text-ink-500">
              {campaigns.total} kampanye personal
            </p>
          </div>

          <FilterBar
            actionPath="/admin/fundraiser"
            searchName="cq"
            searchValue={cq}
            searchPlaceholder="Cari kode, judul, relawan, atau program..."
            hiddenFields={{ tab: "kampanye" }}
            resetHref={cq ? "/admin/fundraiser?tab=kampanye" : undefined}
          />

          <FundraiserCampaignModeration
            items={campaigns.items}
            hasFilter={Boolean(cq)}
            resetHref="/admin/fundraiser?tab=kampanye"
          />

          {campaigns.totalPages > 1 && (
            <UrlPagination
              page={campaigns.page}
              totalPages={campaigns.totalPages}
              paramName="chalaman"
            />
          )}
        </div>
      )}
    </div>
  );
}
