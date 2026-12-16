"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OrganizerLPJStatus } from "@prisma/client";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  approveOrganizerLpjAction,
  requestLpjRevisionAction,
  type LpjActionState,
} from "@/features/distributions/actions/lpj-actions";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export interface AdminLpjItem {
  id: string;
  title: string;
  realizedAmount: string;
  distributedAt: Date;
  recipientDescription: string;
  activitySummary: string;
  evidenceUrls: string[];
  status: OrganizerLPJStatus;
  revisionNote: string | null;
  program: { title: string; slug: string };
  organizer: { name: string };
  withdrawal: { amount: string; transferReference: string | null };
}

const INITIAL_STATE: LpjActionState = { status: "idle" };

export function LpjReviewQueue({ items }: { items: AdminLpjItem[] }) {
  const router = useRouter();
  const [approving, startApprove] = useTransition();
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [revisionState, revisionAction, revisionPending] = useActionState(
    requestLpjRevisionAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (revisionState.status === "success") {
      router.refresh();
    }
  }, [revisionState.status, router]);

  function handleApprove(lpjId: string) {
    setActionMsg(null);
    startApprove(async () => {
      const res = await approveOrganizerLpjAction(lpjId);
      setActionMsg(res.message);
      if (res.ok) router.refresh();
    });
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-ink-900">
          Antrean Review LPJ Organizer ({items.length})
        </h3>
      </div>

      {actionMsg && (
        <p className="text-xs font-medium text-primary">{actionMsg}</p>
      )}
      {revisionState.status !== "idle" && revisionState.message && (
        <p
          className={
            revisionState.status === "success"
              ? "text-xs font-medium text-emerald-700"
              : "text-xs font-medium text-danger"
          }
        >
          {revisionState.message}
        </p>
      )}

      {items.length === 0 ? (
        <p className="text-xs text-ink-500">Belum ada pengajuan LPJ dari organizer.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="space-y-2.5 rounded-lg border border-border-subtle p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-ink-900">{item.title}</p>
                  <p className="text-ink-500">
                    {item.organizer.name} · {item.program.title} · Realisasi{" "}
                    <strong className="text-primary">
                      {formatRupiah(item.realizedAmount)}
                    </strong>{" "}
                    ({formatDate(item.distributedAt, "short")})
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <p className="text-ink-700">
                <strong>Penerima:</strong> {item.recipientDescription}
              </p>

              <div
                className="prose prose-xs max-w-none rounded bg-slate-50 p-2.5 text-ink-700"
                dangerouslySetInnerHTML={{ __html: item.activitySummary }}
              />

              {item.evidenceUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {item.evidenceUrls.map((url, idx) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-border-subtle px-2 py-1 text-[11px] font-semibold text-primary hover:bg-emerald-50"
                    >
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      <span>Bukti #{idx + 1}</span>
                    </a>
                  ))}
                </div>
              )}

              {item.revisionNote && (
                <p className="rounded bg-amber-50 p-2 text-amber-900">
                  Catatan revisi terakhir: {item.revisionNote}
                </p>
              )}

              {item.status === OrganizerLPJStatus.SUBMITTED && (
                <div className="grid gap-3 border-t border-border-subtle pt-3 md:grid-cols-2">
                  <div className="flex items-end">
                    <Button
                      type="button"
                      loading={approving}
                      onClick={() => handleApprove(item.id)}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Setujui &amp; Terbitkan Laporan</span>
                    </Button>
                  </div>
                  <form action={revisionAction} className="space-y-2">
                    <input type="hidden" name="lpjId" value={item.id} />
                    <Textarea
                      label="Catatan Revisi (jika perlu perbaikan)"
                      name="revisionNote"
                      rows={2}
                      required
                      minLength={10}
                      maxLength={500}
                      placeholder="Tuliskan bagian LPJ yang perlu diperbaiki organizer..."
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      loading={revisionPending}
                    >
                      Minta Revisi
                    </Button>
                  </form>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
