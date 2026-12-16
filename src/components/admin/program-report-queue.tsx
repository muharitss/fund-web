"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  ProgramReportReason,
  ProgramReportStatus,
  ProgramStatus,
} from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  reviewProgramReportAction,
  type ReviewReportActionState,
} from "@/features/programs/actions/report-actions";
import { formatDate } from "@/lib/utils/format";
import {
  PROGRAM_REPORT_REASON_LABELS,
  PROGRAM_REPORT_STATUS_META,
} from "@/lib/validations/program-report";

export interface AdminProgramReportItem {
  id: string;
  reason: ProgramReportReason;
  details: string;
  status: ProgramReportStatus;
  reporterEmail: string | null;
  adminNote: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  program: {
    id: string;
    title: string;
    slug: string;
    status: ProgramStatus;
  };
  reporterUser: { name: string | null; email: string } | null;
  reviewedBy: { name: string | null; email: string } | null;
}

function ReportReviewForm({ item }: { item: AdminProgramReportItem }) {
  const [state, formAction, isPending] = useActionState<
    ReviewReportActionState,
    FormData
  >(reviewProgramReportAction, { status: "idle" });

  return (
    <form action={formAction} className="space-y-2.5 border-t border-border-subtle pt-3">
      <input type="hidden" name="reportId" value={item.id} />

      {state.status === "error" && (
        <p className="rounded-md bg-danger-soft px-3 py-1.5 text-xs text-red-800">
          {state.message}
        </p>
      )}
      {state.status === "done" && (
        <p className="rounded-md bg-primary-soft px-3 py-1.5 text-xs text-emerald-900">
          {state.message}
        </p>
      )}

      <input
        type="text"
        name="adminNote"
        placeholder="Catatan tindak lanjut admin (opsional)"
        defaultValue={item.adminNote ?? ""}
        maxLength={500}
        className="min-h-10 w-full rounded-lg border border-border-subtle px-3 text-xs text-ink-900 focus:border-primary focus:outline-none"
      />

      <label className="flex items-center gap-2 text-xs text-ink-700">
        <input
          type="checkbox"
          name="suspendProgram"
          value="true"
          className="h-4 w-4 rounded border-border-subtle text-primary"
        />
        <span>Tangguhkan (SUSPENDED) program jika aduan ditindaklanjuti</span>
      </label>

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          name="status"
          value={ProgramReportStatus.REVIEWED}
          size="sm"
          loading={isPending}
        >
          Tandai Ditindaklanjuti
        </Button>
        <Button
          type="submit"
          name="status"
          value={ProgramReportStatus.DISMISSED}
          variant="outline"
          size="sm"
          loading={isPending}
        >
          Tolak Aduan
        </Button>
      </div>
    </form>
  );
}

export function ProgramReportQueue({
  items,
}: {
  items: AdminProgramReportItem[];
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="Tidak ada aduan program"
        description="Belum ada aduan pada status filter ini."
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const meta = PROGRAM_REPORT_STATUS_META[item.status];
        return (
          <Card key={item.id} className="space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={meta.variant}>{meta.label}</Badge>
                  <span className="text-xs font-semibold text-ink-900">
                    {PROGRAM_REPORT_REASON_LABELS[item.reason]}
                  </span>
                </div>
                <p className="text-xs text-ink-500">
                  Program:{" "}
                  <Link
                    href={`/admin/program/${item.program.id}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    {item.program.title}
                  </Link>{" "}
                  ({item.program.status})
                </p>
              </div>
              <span className="text-xs text-ink-500">
                {formatDate(item.createdAt, "datetime")}
              </span>
            </div>

            <p className="rounded-lg bg-secondary p-3 text-xs leading-relaxed text-ink-800">
              {item.details}
            </p>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
              <span>
                Pelapor:{" "}
                {item.reporterUser?.name ||
                  item.reporterUser?.email ||
                  item.reporterEmail ||
                  "Guest anonim"}
              </span>
              {item.reviewedBy && item.reviewedAt && (
                <span>
                  Ditinjau oleh {item.reviewedBy.name ?? item.reviewedBy.email}{" "}
                  ({formatDate(item.reviewedAt, "datetime")})
                </span>
              )}
            </div>

            {item.status === ProgramReportStatus.OPEN ? (
              <ReportReviewForm item={item} />
            ) : (
              item.adminNote && (
                <p className="text-xs text-ink-600">
                  <strong>Catatan Admin:</strong> {item.adminNote}
                </p>
              )
            )}
          </Card>
        );
      })}
    </div>
  );
}
