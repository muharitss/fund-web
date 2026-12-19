"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FundraiserApplicationStatus } from "@prisma/client";
import { CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { FUNDRAISER_APPLICATION_STATUS_META } from "@/config/fundraiser";
import {
  approveFundraiserAction,
  rejectFundraiserAction,
  type FundraiserActionState,
} from "@/features/fundraisers/actions/fundraiser-actions";
import type { FundraiserApplicationListItem } from "@/features/fundraisers/services/review-application";
import { formatDate } from "@/lib/utils/format";

const INITIAL_STATE: FundraiserActionState = { status: "idle" };

function FundraiserApplicationRow({
  item,
}: {
  item: FundraiserApplicationListItem;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [approveState, approveAction, approvePending] = useActionState(
    approveFundraiserAction,
    INITIAL_STATE,
  );
  const [rejectState, rejectAction, rejectPending] = useActionState(
    rejectFundraiserAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (approveState.status === "success" && approveState.message) {
      showToast({ message: approveState.message, variant: "success" });
      router.refresh();
    } else if (approveState.status === "error" && approveState.message) {
      showToast({ message: approveState.message, variant: "error" });
    }
  }, [approveState, router, showToast]);

  useEffect(() => {
    if (rejectState.status === "success" && rejectState.message) {
      showToast({ message: rejectState.message, variant: "success" });
      router.refresh();
    } else if (rejectState.status === "error" && rejectState.message) {
      showToast({ message: rejectState.message, variant: "error" });
    }
  }, [rejectState, router, showToast]);

  const meta = FUNDRAISER_APPLICATION_STATUS_META[item.status];
  const isPending = item.status === FundraiserApplicationStatus.PENDING;

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-ink-900">
            {item.userName ?? "Pengguna"} ({item.userEmail})
          </p>
          <p className="text-xs text-ink-500">
            Diajukan {formatDate(item.createdAt, "datetime")} · Role saat ini: {item.userRole}
          </p>
        </div>
        <Badge variant={meta.variant}>{meta.label}</Badge>
      </div>

      <p className="whitespace-pre-line text-sm text-ink-700">{item.motivation}</p>

      {item.socialMediaUrl && (
        <p className="text-xs text-primary">Media Sosial: {item.socialMediaUrl}</p>
      )}

      {item.rejectionReason && (
        <p className="rounded bg-red-50 p-2 text-xs text-red-700">
          Alasan ditolak: {item.rejectionReason}
        </p>
      )}

      {isPending && (
        <div className="flex flex-col gap-3 border-t border-border-subtle pt-3 lg:flex-row lg:items-end">
          <form action={approveAction}>
            <input type="hidden" name="applicationId" value={item.id} />
            <Button type="submit" size="sm" loading={approvePending}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Setujui</span>
            </Button>
          </form>

          <form action={rejectAction} className="flex flex-1 flex-wrap items-end gap-2">
            <input type="hidden" name="applicationId" value={item.id} />
            <div className="min-w-[220px] flex-1">
              <Input
                label="Alasan Penolakan (min. 10 karakter)"
                name="rejectionReason"
                required
                minLength={10}
                maxLength={500}
                placeholder="Tuliskan alasan penolakan..."
              />
            </div>
            <Button type="submit" variant="danger" size="sm" loading={rejectPending}>
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Tolak</span>
            </Button>
          </form>
        </div>
      )}
    </Card>
  );
}

export function FundraiserReviewList({
  items,
}: {
  items: FundraiserApplicationListItem[];
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="Belum ada pengajuan fundraiser"
        description="Pengajuan relawan fundraiser akan muncul di sini."
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <FundraiserApplicationRow key={item.id} item={item} />
      ))}
    </div>
  );
}
