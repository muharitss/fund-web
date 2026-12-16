import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DistributionReportStatus } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import {
  DistributionReportForm,
  PublishReportButton,
} from "@/components/admin/distribution-admin-forms";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getAdminDistributionReportDetail } from "@/features/distributions/services/get-program-distributions";
import { requireAdminPagePermission } from "@/lib/auth/guards";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Laporan Penyaluran | Admin",
};

function toDateInput(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default async function AdminDistributionReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPagePermission("/admin/penyaluran", "FINANCE_VIEW");
  const { id } = await params;
  const report = await getAdminDistributionReportDetail(id);
  if (!report) notFound();

  const isPublished = report.status === DistributionReportStatus.PUBLISHED;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/penyaluran"
        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali</span>
      </Link>

      <PageHeader
        title={report.title}
        description={`Program: ${report.program.title} · Periode ${formatDate(report.periodStart, "short")} – ${formatDate(report.periodEnd, "short")}`}
        actions={
          <div className="flex items-center gap-2">
            {report.isDemo && <Badge variant="warning">Contoh / Demo</Badge>}
            <StatusBadge status={report.status} />
          </div>
        }
      />

      <Card className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-ink-500">Total Penyaluran Dihitung Sistem</p>
            <p className="text-xl font-bold text-primary">
              {formatRupiah(report.totalDistributed)}
            </p>
          </div>
          {!isPublished && <PublishReportButton reportId={report.id} />}
        </div>

        <p className="text-sm text-ink-700">{report.summary}</p>
        {report.revisionOf && (
          <p className="rounded bg-slate-100 p-2 text-ink-700">
            Revisi dari laporan{" "}
            <Link
              href={`/admin/penyaluran/${report.revisionOf.id}`}
              className="font-semibold text-primary underline"
            >
              {report.revisionOf.title}
            </Link>
            {report.revisionNote ? ` — ${report.revisionNote}` : ""}
          </p>
        )}
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-bold text-ink-900">
          Rincian Penyaluran Termuat ({report.items.length})
        </h3>
        <ul className="divide-y divide-border-subtle text-xs">
          {report.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
              <div>
                <p className="font-semibold text-ink-900">
                  {item.recipientDescription}
                </p>
                <p className="text-ink-500">{item.description}</p>
                <p className="text-[11px] text-ink-500">
                  {formatDate(item.distributedAt, "short")}
                </p>
              </div>
              <span className="shrink-0 font-bold text-ink-900">
                {formatRupiah(item.amount)}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {isPublished ? (
        <div className="space-y-2">
          <p className="text-xs text-ink-500">
            Laporan yang sudah diterbitkan tidak dapat diubah langsung. Gunakan formulir
            di bawah untuk menerbitkan versi revisi baru.
          </p>
          <DistributionReportForm
            programs={[{ id: report.program.id, title: report.program.title }]}
            distributions={report.programDistributions}
            revisionOfId={report.id}
          />
        </div>
      ) : (
        <DistributionReportForm
          programs={[{ id: report.program.id, title: report.program.title }]}
          distributions={report.programDistributions}
          initial={{
            reportId: report.id,
            programId: report.programId,
            title: report.title,
            summary: report.summary,
            periodStart: toDateInput(report.periodStart),
            periodEnd: toDateInput(report.periodEnd),
            selectedIds: report.items.map((i) => i.id),
            isDemo: report.isDemo,
          }}
        />
      )}
    </div>
  );
}
