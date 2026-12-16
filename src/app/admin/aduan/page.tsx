import type { Metadata } from "next";
import { ProgramReportStatus } from "@prisma/client";
import { FilterBar } from "@/components/admin/filter-bar";
import { PageHeader } from "@/components/admin/page-header";
import { ProgramReportQueue } from "@/components/admin/program-report-queue";
import { UrlPagination } from "@/components/shared/url-pagination";
import { listProgramReportsForAdmin } from "@/features/programs/services/program-abuse-report";
import { requireAdminPagePermission } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Aduan Program | Admin",
};

export default async function AdminProgramReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPagePermission("/admin/aduan", "VERIFIER_MANAGE");
  const raw = await searchParams;
  const statusRaw = typeof raw.status === "string" ? raw.status : undefined;
  const status =
    statusRaw &&
    Object.values(ProgramReportStatus).includes(statusRaw as ProgramReportStatus)
      ? (statusRaw as ProgramReportStatus)
      : ProgramReportStatus.OPEN;
  const page = Math.max(
    1,
    Number(typeof raw.page === "string" ? raw.page : 1) || 1,
  );

  const data = await listProgramReportsForAdmin({ status, page });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Antrean Aduan Program"
        description="Tinjau laporan komunitas terkait program penggalangan dana sebelum mengambil tindakan moderasi."
      />

      <FilterBar
        actionPath="/admin/aduan"
        searchPlaceholder="(Gunakan filter status)"
        resetHref="/admin/aduan"
        selects={[
          {
            name: "status",
            label: "Status Aduan",
            value: data.activeStatus,
            options: [
              { value: ProgramReportStatus.OPEN, label: "Menunggu Tinjauan" },
              { value: ProgramReportStatus.REVIEWED, label: "Ditindaklanjuti" },
              { value: ProgramReportStatus.DISMISSED, label: "Ditolak" },
            ],
          },
        ]}
      />

      <ProgramReportQueue items={data.items} />
      <UrlPagination page={data.page} totalPages={data.totalPages} />
    </div>
  );
}
