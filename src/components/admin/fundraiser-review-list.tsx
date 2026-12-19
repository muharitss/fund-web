"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FundraiserApplicationStatus, Role } from "@prisma/client";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  XCircle,
} from "lucide-react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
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

const ROLE_LABELS: Record<Role, string> = {
  [Role.USER]: "Pengguna",
  [Role.FUNDRAISER]: "Fundraiser",
  [Role.ORGANIZER]: "Organizer",
  [Role.ADMIN]: "Admin",
};

function parseSafeHttpUrl(raw: string): { href: string; label: string } | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const compact = `${parsed.host}${path}`;
    return {
      href: parsed.toString(),
      label: compact.length > 44 ? `${compact.slice(0, 41)}...` : compact,
    };
  } catch {
    return null;
  }
}

type ReviewDialogState = {
  mode: "approve" | "reject";
  item: FundraiserApplicationListItem;
} | null;

export function FundraiserReviewList({
  items,
  hasFilter = false,
  resetHref = "/admin/fundraiser",
}: {
  items: FundraiserApplicationListItem[];
  hasFilter?: boolean;
  resetHref?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<ReviewDialogState>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirm({ reason }: { reason: string }) {
    if (!dialog) return;
    const { mode, item } = dialog;
    startTransition(async () => {
      const formData = new FormData();
      formData.set("applicationId", item.id);
      if (mode === "reject") {
        formData.set("rejectionReason", reason);
      }

      const res =
        mode === "approve"
          ? await approveFundraiserAction(INITIAL_STATE, formData)
          : await rejectFundraiserAction(INITIAL_STATE, formData);

      if (res.status === "success") {
        setDialog(null);
        showToast({
          message:
            res.message ??
            (mode === "approve"
              ? "Pengajuan fundraiser disetujui."
              : "Pengajuan fundraiser ditolak."),
          variant: "success",
        });
        router.refresh();
      } else if (res.message) {
        showToast({ message: res.message, variant: "error" });
      }
    });
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title={
          hasFilter
            ? "Tidak ada pengajuan yang cocok"
            : "Belum ada pengajuan fundraiser"
        }
        description={
          hasFilter
            ? "Coba ubah kata kunci pencarian atau pilih status lain."
            : "Pengajuan relawan fundraiser baru akan muncul di sini."
        }
        action={
          hasFilter ? (
            <Link
              href={resetHref}
              className="inline-flex min-h-10 items-center rounded-lg border border-border-subtle bg-white px-4 text-xs font-semibold text-ink-900 hover:bg-slate-50"
            >
              Reset Filter
            </Link>
          ) : undefined
        }
      />
    );
  }

  return (
    <>
      <Card padded={false} className="overflow-hidden">
        <ul className="divide-y divide-border-subtle">
          {items.map((item) => {
            const meta = FUNDRAISER_APPLICATION_STATUS_META[item.status];
            const isPendingStatus =
              item.status === FundraiserApplicationStatus.PENDING;
            const displayName = item.userName?.trim() || "Pengguna";
            const safeSocial = item.socialMediaUrl
              ? parseSafeHttpUrl(item.socialMediaUrl)
              : null;

            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-slate-50/50 lg:flex-row lg:items-start lg:justify-between lg:gap-6"
              >
                <div className="max-w-3xl min-w-0 flex-1 space-y-2.5">
                  <div className="flex items-start gap-3">
                    <Avatar name={displayName} size="sm" />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink-900">
                          {displayName}
                        </p>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </div>
                      <p className="truncate text-xs text-ink-500">
                        {item.userEmail} · {ROLE_LABELS[item.userRole]}
                      </p>
                    </div>
                  </div>

                  <p className="whitespace-pre-line text-sm leading-relaxed text-ink-700">
                    {item.motivation}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Diajukan {formatDate(item.createdAt, "datetime")}</span>
                    </span>
                    {item.reviewedAt && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Ditinjau {formatDate(item.reviewedAt, "datetime")}
                        </span>
                      </span>
                    )}
                    {safeSocial ? (
                      <a
                        href={safeSocial.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{safeSocial.label}</span>
                      </a>
                    ) : (
                      item.socialMediaUrl && (
                        <span>Media sosial: {item.socialMediaUrl}</span>
                      )
                    )}
                  </div>

                  {item.rejectionReason && (
                    <p className="rounded-lg border border-red-200/80 bg-danger-soft/70 px-3 py-2 text-xs text-red-800">
                      Alasan penolakan: {item.rejectionReason}
                    </p>
                  )}
                </div>

                {isPendingStatus && (
                  <div className="flex shrink-0 items-center gap-2 lg:pt-0.5">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() => setDialog({ mode: "approve", item })}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Setujui</span>
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => setDialog({ mode: "reject", item })}
                      className="border-red-200 text-danger hover:border-red-300 hover:bg-danger-soft"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Tolak</span>
                      </span>
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <ConfirmDialog
        key={dialog ? `${dialog.mode}-${dialog.item.id}` : "closed"}
        open={Boolean(dialog)}
        onClose={() => {
          if (!isPending) setDialog(null);
        }}
        title={
          dialog?.mode === "approve"
            ? "Setujui Pengajuan Fundraiser"
            : "Tolak Pengajuan Fundraiser"
        }
        description={
          dialog?.mode === "approve"
            ? `Akun ${dialog.item.userName?.trim() || dialog.item.userEmail} akan diaktifkan sebagai relawan fundraiser dan mendapatkan kode referral.`
            : `Tuliskan alasan penolakan untuk ${dialog?.item.userName?.trim() || dialog?.item.userEmail || "pemohon ini"}.`
        }
        confirmVariant={dialog?.mode === "reject" ? "danger" : "primary"}
        confirmLabel={
          dialog?.mode === "reject" ? "Tolak Pengajuan" : "Setujui"
        }
        requireReason={dialog?.mode === "reject"}
        reasonLabel="Alasan Penolakan"
        reasonMinLength={10}
        reasonMaxLength={500}
        reasonPlaceholder="Jelaskan alasan penolakan (minimal 10 karakter)..."
        loading={isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
