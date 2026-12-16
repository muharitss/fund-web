"use client";

import { useState } from "react";
import { ArrowRight, Image as ImageIcon, X } from "lucide-react";
import { SafeImage } from "@/components/shared/safe-image";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { PublicProgramDistributionSummary } from "@/features/distributions/services/get-program-distributions";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface DistributionReportListProps {
  summary: PublicProgramDistributionSummary;
}

export function DistributionReportList({ summary }: DistributionReportListProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const timelineSteps = [
    { label: "Terkumpul", value: summary.collectedAmount, highlight: false },
    { label: "Dicairkan", value: summary.disbursedAmount, highlight: false },
    { label: "Disalurkan", value: summary.distributedAmount, highlight: true },
    { label: "Sisa Platform", value: summary.remainingAmount, highlight: false },
  ];

  return (
    <div className="space-y-3">
      <Card className="space-y-3 p-3.5">
        <p className="text-xs font-bold text-ink-900">
          Alur &amp; Alokasi Dana Program
        </p>
        <div className="grid grid-cols-2 gap-2">
          {timelineSteps.map((step, idx) => (
            <div
              key={step.label}
              className="rounded-lg border border-border-subtle bg-secondary p-2.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-ink-500">
                  {idx + 1}. {step.label}
                </span>
                {idx < timelineSteps.length - 1 && (
                  <ArrowRight
                    className="h-3 w-3 text-ink-400"
                    aria-hidden="true"
                  />
                )}
              </div>
              <p
                className={
                  step.highlight
                    ? "mt-1 text-xs font-bold text-primary"
                    : "mt-1 text-xs font-bold text-ink-900"
                }
              >
                {formatRupiah(step.value)}
              </p>
            </div>
          ))}
        </div>
        <p className="border-t border-border-subtle pt-2 text-[11px] text-ink-500">
          Ringkasan di atas berasal dari pencatatan transaksi PAID, pencairan
          terbayar, dan penyaluran internal platform.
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
            <Card key={report.id} className="space-y-2 p-3.5">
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

              {report.attachmentUrls.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-600">
                    <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lampiran Bukti ({report.attachmentUrls.length})</span>
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {report.attachmentUrls.map((url, idx) => (
                      <button
                        key={`${report.id}-att-${idx}`}
                        type="button"
                        onClick={() => setPreviewUrl(url)}
                        aria-label={`Perbesar lampiran ${idx + 1} untuk ${report.title}`}
                        className="relative aspect-square min-h-11 overflow-hidden rounded-lg border border-border-subtle bg-slate-100 focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <SafeImage
                          src={url}
                          alt={`Lampiran ${idx + 1} ${report.title}`}
                          fill
                          sizes="120px"
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {report.revisionNote && (
                <p className="text-[11px] text-ink-500">
                  Catatan revisi: {report.revisionNote}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      {previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau lampiran laporan penyaluran"
          className="fixed inset-0 z-50 mx-auto flex max-w-[430px] items-center justify-center bg-slate-900/80 p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div
            className="relative w-full space-y-3 rounded-xl bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-900">
                Lampiran Penyaluran
              </span>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                aria-label="Tutup pratinjau lampiran"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-100">
              <SafeImage
                src={previewUrl}
                alt="Pratinjau lampiran penyaluran"
                fill
                sizes="400px"
                className="object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
