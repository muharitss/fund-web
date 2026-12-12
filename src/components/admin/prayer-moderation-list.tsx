"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PrayerStatus } from "@prisma/client";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  bulkModeratePrayersAction,
  moderatePrayerAction,
} from "@/features/prayers/actions/prayer-moderation-actions";
import { formatDate } from "@/lib/utils/format";

export interface PrayerModerationItem {
  id: string;
  realDonorName: string;
  isAnonymous: boolean;
  message: string;
  status: PrayerStatus;
  rejectionReason: string | null;
  createdAt: Date;
  program: { id: string; title: string; slug: string };
}

export function PrayerModerationList({ items }: { items: PrayerModerationItem[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkReason, setBulkReason] = useState("");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  function toggleItem(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleSingle(prayerId: string, nextStatus: PrayerStatus) {
    startTransition(async () => {
      const res = await moderatePrayerAction({
        prayerId,
        nextStatus,
        reason: nextStatus === PrayerStatus.REJECTED ? bulkReason || undefined : undefined,
      });
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  function handleBulk(nextStatus: "APPROVED" | "REJECTED") {
    if (selected.length === 0) return;
    startTransition(async () => {
      const res = await bulkModeratePrayersAction({
        prayerIds: selected,
        nextStatus,
        reason: nextStatus === PrayerStatus.REJECTED ? bulkReason || undefined : undefined,
      });
      setFeedback(res);
      if (res.ok) {
        setSelected([]);
        router.refresh();
      }
    });
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="Antrean doa kosong"
        description="Hanya doa dari donasi berstatus PAID yang masuk antrean moderasi."
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={selected.length === items.length && items.length > 0}
            onChange={(e) =>
              setSelected(e.target.checked ? items.slice(0, 50).map((i) => i.id) : [])
            }
            aria-label="Pilih semua doa"
            className="h-4 w-4"
          />
          <span className="font-medium text-ink-700">
            {selected.length} dipilih (maks. 50)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={bulkReason}
            onChange={(e) => setBulkReason(e.target.value)}
            placeholder="Catatan penolakan (disarankan)..."
            className="min-h-9 rounded-lg border border-border-subtle px-3 text-xs text-ink-900"
          />
          <Button
            type="button"
            size="sm"
            disabled={selected.length === 0 || isPending}
            onClick={() => handleBulk(PrayerStatus.APPROVED)}
          >
            Setujui Massal
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            disabled={selected.length === 0 || isPending}
            onClick={() => handleBulk(PrayerStatus.REJECTED)}
          >
            Tolak Massal
          </Button>
        </div>
      </Card>

      {feedback && (
        <p
          className={
            feedback.ok
              ? "text-xs font-medium text-emerald-700"
              : "text-xs font-medium text-danger"
          }
        >
          {feedback.message}
        </p>
      )}

      <div className="space-y-2.5">
        {items.map((item) => (
          <Card key={item.id} className="space-y-2 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={selected.includes(item.id)}
                  onChange={() => toggleItem(item.id)}
                  aria-label={`Pilih doa dari ${item.realDonorName}`}
                  className="mt-1 h-4 w-4"
                />
                <div className="text-xs">
                  <p className="font-semibold text-ink-900">
                    {item.realDonorName}
                    {item.isAnonymous ? " (Tampil di publik: Hamba Allah)" : ""}
                  </p>
                  <p className="text-ink-500">
                    {item.program.title} · {formatDate(item.createdAt, "datetime")}
                  </p>
                </div>
              </div>
              <StatusBadge status={item.status} />
            </div>

            <p className="rounded-lg bg-slate-50 p-3 text-sm text-ink-900">
              {item.message}
            </p>

            {item.rejectionReason && (
              <p className="text-xs text-danger">Catatan: {item.rejectionReason}</p>
            )}

            <div className="flex flex-wrap gap-2">
              {item.status !== PrayerStatus.APPROVED && (
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleSingle(item.id, PrayerStatus.APPROVED)}
                >
                  Setujui
                </Button>
              )}
              {item.status !== PrayerStatus.REJECTED && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={isPending}
                  onClick={() => handleSingle(item.id, PrayerStatus.REJECTED)}
                >
                  Tolak
                </Button>
              )}
              {item.status !== PrayerStatus.PENDING && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => handleSingle(item.id, PrayerStatus.PENDING)}
                >
                  Kembalikan ke Menunggu
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
