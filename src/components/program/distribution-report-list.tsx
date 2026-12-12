import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { PublicProgramDistributionSummary } from "@/features/distributions/services/get-program-distributions";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface DistributionReportListProps {
  summary: PublicProgramDistributionSummary;
}

export function DistributionReportList({ summary }: DistributionReportListProps) {
  return (
    <div className="space-y-3">
      <Card className="space-y-2.5 p-3.5">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[11px] text-ink-500">Terkumpul</p>
            <p className="text-xs font-bold text-ink-900">
              {formatRupiah(summary.collectedAmount)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-500">Dicairkan</p>
            <p className="text-xs font-bold text-ink-900">
              {formatRupiah(summary.disbursedAmount)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-500">Disalurkan</p>
            <p className="text-xs font-bold text-primary">
              {formatRupiah(summary.distributedAmount)}
            </p>
          </div>
        </div>
        <p className="border-t border-border-subtle pt-2 text-[11px] text-ink-500">
          Ringkasan di atas berasal dari pencatatan penyaluran internal platform.
        </p>
      </Card>

      {summary.reports.length === 0 ? (
        <EmptyState
          title="Belum ada laporan penyaluran"
          description="Laporan penyaluran yang dipublikasikan admin akan tampil di sini."
        />
      ) : (
        <div className="space-y-2.5">
          {summary.reports.map((report) => (
            <Card key={report.id} className="space-y-1.5 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-ink-900">{report.title}</h3>
                {report.isDemo && (
                  <Badge variant="warning" className="shrink-0">
                    Contoh/Demo
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-ink-500">
                Periode {formatDate(report.periodStart, "short")} –{" "}
                {formatDate(report.periodEnd, "short")} · Disalurkan{" "}
                <strong className="text-primary">
                  {formatRupiah(report.totalDistributed)}
                </strong>
              </p>
              <p className="text-xs leading-relaxed text-ink-700">{report.summary}</p>
              {report.revisionNote && (
                <p className="text-[11px] text-ink-500">
                  Catatan revisi: {report.revisionNote}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
