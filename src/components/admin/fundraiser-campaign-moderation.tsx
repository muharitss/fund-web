"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, EyeOff, MousePointerClick, RotateCcw, Target } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import {
  moderatePersonalCampaignAction,
  type FundraiserActionState,
} from "@/features/fundraisers/actions/fundraiser-actions";
import { formatRupiah } from "@/lib/utils/format";

export interface AdminPersonalCampaignItem {
  id: string;
  code: string;
  customTitle: string | null;
  personalStory: string | null;
  personalTarget: string | null;
  isPublished: boolean;
  moderatedNote: string | null;
  clickCount: number;
  fundraiser: { displayName: string; user: { email: string } };
  program: { title: string; slug: string };
}

const INITIAL_STATE: FundraiserActionState = { status: "idle" };

export function FundraiserCampaignModeration({
  items,
  hasFilter = false,
  resetHref = "/admin/fundraiser?tab=kampanye",
}: {
  items: AdminPersonalCampaignItem[];
  hasFilter?: boolean;
  resetHref?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [target, setTarget] = useState<AdminPersonalCampaignItem | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirm({ reason }: { reason: string }) {
    if (!target) return;
    const nextPublished = !target.isPublished;
    startTransition(async () => {
      const formData = new FormData();
      formData.set("referralId", target.id);
      formData.set("isPublished", nextPublished ? "true" : "false");
      if (!nextPublished) {
        formData.set("moderatedNote", reason);
      }

      const res = await moderatePersonalCampaignAction(INITIAL_STATE, formData);
      if (res.status === "success") {
        setTarget(null);
        showToast({
          message:
            res.message ?? "Status kampanye personal berhasil diperbarui.",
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
            ? "Kampanye personal tidak ditemukan"
            : "Belum ada kampanye personal"
        }
        description={
          hasFilter
            ? "Coba ubah kata kunci pencarian."
            : "Tautan kampanye personal dari relawan fundraiser akan muncul di sini."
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
            const title = item.customTitle ?? item.program.title;
            const showProgramName =
              Boolean(item.customTitle) &&
              item.customTitle !== item.program.title;

            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-slate-50/50 lg:flex-row lg:items-start lg:justify-between lg:gap-6"
              >
                <div className="max-w-3xl min-w-0 flex-1 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink-900">
                        {title}
                      </p>
                      <Badge variant={item.isPublished ? "success" : "danger"}>
                        {item.isPublished ? "Tayang" : "Dinonaktifkan"}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-500">
                      {item.fundraiser.displayName} ({item.fundraiser.user.email})
                      {showProgramName ? ` · Program: ${item.program.title}` : ""}
                    </p>
                  </div>

                  {item.personalStory && (
                    <p className="whitespace-pre-line rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-ink-700">
                      {item.personalStory}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                    <Link
                      href={`/program/${item.program.slug}/f/${item.code}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Buka halaman</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-ink-700">
                        {item.code}
                      </span>
                    </Link>
                    <span className="inline-flex items-center gap-1.5">
                      <MousePointerClick
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>{item.clickCount} klik</span>
                    </span>
                    {item.personalTarget && (
                      <span className="inline-flex items-center gap-1.5">
                        <Target className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Target {formatRupiah(item.personalTarget)}</span>
                      </span>
                    )}
                  </div>

                  {item.moderatedNote && (
                    <p className="rounded-lg border border-amber-200/80 bg-warning-soft/80 px-3 py-2 text-xs text-amber-900">
                      Catatan moderasi: {item.moderatedNote}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2 lg:pt-0.5">
                  {item.isPublished ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => setTarget(item)}
                      className="border-red-200 text-danger hover:border-red-300 hover:bg-danger-soft"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                        <span>Nonaktifkan</span>
                      </span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => setTarget(item)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Aktifkan Kembali</span>
                      </span>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <ConfirmDialog
        key={target ? `${target.id}-${target.isPublished}` : "closed"}
        open={Boolean(target)}
        onClose={() => {
          if (!isPending) setTarget(null);
        }}
        title={
          target?.isPublished
            ? "Nonaktifkan Kampanye Personal"
            : "Aktifkan Kembali Kampanye Personal"
        }
        description={
          target?.isPublished
            ? `Tautan kampanye "${target.customTitle ?? target.program.title}" (${target.code}) akan disembunyikan dari publik dan fundraiser menerima notifikasi.`
            : `Tautan kampanye "${target?.customTitle ?? target?.program.title ?? ""}" (${target?.code ?? ""}) akan ditayangkan kembali ke publik.`
        }
        confirmVariant={target?.isPublished ? "danger" : "primary"}
        confirmLabel={
          target?.isPublished ? "Nonaktifkan" : "Aktifkan Kembali"
        }
        requireReason={Boolean(target?.isPublished)}
        reasonLabel="Catatan Penonaktifan"
        reasonMinLength={5}
        reasonMaxLength={300}
        reasonPlaceholder="Contoh: Narasi ajakan belum akurat atau melanggar ketentuan."
        loading={isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
