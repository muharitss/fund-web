import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import {
  DistributionReportForm,
  RecordDistributionForm,
} from "@/components/admin/distribution-admin-forms";
import { LpjReviewQueue } from "@/components/admin/lpj-review-queue";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getAdminDistributionsOverview } from "@/features/distributions/services/get-program-distributions";
import { listAdminLpjSubmissions } from "@/features/distributions/services/organizer-lpj";
import { requirePageRole } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Penyaluran & Laporan | Admin",
};

export default async function AdminDistributionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePageRole("/admin/penyaluran", Role.ADMIN);
  const raw = await searchParams;
  const programId =
    typeof raw.programId === "string" && raw.programId ? raw.programId : undefined;

  const [data, lpjQueue] = await Promise.all([
    getAdminDistributionsOverview(programId),
    listAdminLpjSubmissions(programId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penyaluran & Laporan Transparansi"
        description="Catat penyaluran dana sesuai pencairan PAID dan susun laporan penyaluran publik."
      />

      <LpjReviewQueue items={lpjQueue} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <RecordDistributionForm
          programs={data.programs}
          paidWithdrawals={data.paidWithdrawals}
        />
        <DistributionReportForm
          programs={data.programs}
          distributions={data.distributions}
        />
      </div>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Daftar Laporan Penyaluran ({data.reports.length})
        </h3>
        {data.reports.length === 0 ? (
          <p className="text-xs text-ink-500">Belum ada laporan penyaluran.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-border-subtle bg-slate-50 text-ink-500">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Judul</th>
                  <th className="px-3 py-2.5 font-semibold">Program</th>
                  <th className="px-3 py-2.5 font-semibold">Periode</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.reports.map((report) => (
                  <tr key={report.id}>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/admin/penyaluran/${report.id}`}
                          className="font-semibold text-ink-900 hover:text-primary"
                        >
                          {report.title}
                        </Link>
                        {report.isDemo && <Badge variant="warning">Demo</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-ink-700">{report.program.title}</td>
                    <td className="px-3 py-2.5 text-ink-500">
                      {formatDate(report.periodStart, "short")} –{" "}
                      {formatDate(report.periodEnd, "short")}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-primary">
                      {formatRupiah(report.totalDistributed)}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={report.status} />
                    </td>
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/admin/penyaluran/${report.id}`}
                        className="inline-flex min-h-8 items-center rounded border border-border-subtle px-2.5 font-semibold text-ink-900 hover:bg-slate-50"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
