"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ProgramStatus } from "@prisma/client";
import { ExternalLink, Star } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  approveProgramAction,
  changeProgramStatusAction,
  rejectProgramAction,
  toggleProgramFeaturedAction,
  toggleProgramUpdateHiddenAction,
} from "@/features/programs/actions/admin-program-actions";

export interface ProgramAdminActionsProps {
  programId: string;
  status: ProgramStatus;
  isFeatured: boolean;
}

export function ProgramAdminActions({
  programId,
  status,
  isFeatured,
}: ProgramAdminActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const [dialogMode, setDialogMode] = useState<"reject" | "suspend" | null>(null);

  function runAction(fn: () => Promise<{ ok: boolean; message: string }>) {
    startTransition(async () => {
      const res = await fn();
      setFeedback(res);
      if (res.ok) {
        setDialogMode(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status === ProgramStatus.PENDING && (
          <>
            <Button
              type="button"
              size="sm"
              loading={isPending}
              onClick={() => runAction(() => approveProgramAction(programId, true))}
            >
              Setujui &amp; Aktifkan
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={isPending}
              onClick={() => runAction(() => approveProgramAction(programId, false))}
            >
              Setujui Saja
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              disabled={isPending}
              onClick={() => setDialogMode("reject")}
            >
              Tolak
            </Button>
          </>
        )}

        {status === ProgramStatus.APPROVED && (
          <Button
            type="button"
            size="sm"
            loading={isPending}
            onClick={() =>
              runAction(() =>
                changeProgramStatusAction(programId, ProgramStatus.ACTIVE),
              )
            }
          >
            Aktifkan Program
          </Button>
        )}

        {status === ProgramStatus.ACTIVE && (
          <>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={isPending}
              onClick={() =>
                runAction(() =>
                  changeProgramStatusAction(programId, ProgramStatus.COMPLETED),
                )
              }
            >
              Tandai Selesai
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              disabled={isPending}
              onClick={() => setDialogMode("suspend")}
            >
              Tangguhkan
            </Button>
          </>
        )}

        {status === ProgramStatus.SUSPENDED && (
          <Button
            type="button"
            size="sm"
            loading={isPending}
            onClick={() =>
              runAction(() =>
                changeProgramStatusAction(programId, ProgramStatus.ACTIVE),
              )
            }
          >
            Pulihkan ke Aktif
          </Button>
        )}

        <Button
          type="button"
          size="sm"
          variant="ghost"
          loading={isPending}
          onClick={() =>
            runAction(() => toggleProgramFeaturedAction(programId, !isFeatured))
          }
        >
          <Star
            className={isFeatured ? "h-4 w-4 fill-amber-400 text-amber-500" : "h-4 w-4"}
            aria-hidden="true"
          />
          <span>{isFeatured ? "Hapus Unggulan" : "Jadikan Unggulan"}</span>
        </Button>
      </div>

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

      <ConfirmDialog
        open={dialogMode === "reject"}
        onClose={() => setDialogMode(null)}
        title="Tolak Pengajuan Program"
        description="Organizer akan menerima alasan penolakan ini agar dapat memperbaiki program."
        confirmLabel="Tolak Program"
        confirmVariant="danger"
        requireReason
        reasonLabel="Alasan Penolakan"
        loading={isPending}
        onConfirm={({ reason }) =>
          runAction(() => rejectProgramAction(programId, reason))
        }
      />

      <ConfirmDialog
        open={dialogMode === "suspend"}
        onClose={() => setDialogMode(null)}
        title="Tangguhkan Program"
        description="Program yang ditangguhkan tidak menerima donasi baru. Transaksi lama tidak dihapus."
        confirmLabel="Tangguhkan Program"
        confirmVariant="danger"
        requireReason
        reasonLabel="Alasan Penangguhan"
        loading={isPending}
        onConfirm={({ reason }) =>
          runAction(() =>
            changeProgramStatusAction(programId, ProgramStatus.SUSPENDED, reason),
          )
        }
      />
    </div>
  );
}

export function ProgramUpdateHideButton({
  updateId,
  isHidden,
}: {
  updateId: string;
  isHidden: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant={isHidden ? "secondary" : "ghost"}
      loading={isPending}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleProgramUpdateHiddenAction(updateId, !isHidden);
          if (res.ok) router.refresh();
        })
      }
    >
      {isHidden ? "Tampilkan Lagi" : "Sembunyikan"}
    </Button>
  );
}

export function PrivateDocumentButton({ docId, label }: { docId: string; label: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOpen() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/organizer/documents/${docId}`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Gagal membuka dokumen.");
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Gagal mengakses dokumen.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <Button type="button" size="sm" variant="secondary" loading={loading} onClick={handleOpen}>
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label}</span>
      </Button>
      {error && <p className="text-[11px] text-danger">{error}</p>}
    </div>
  );
}
