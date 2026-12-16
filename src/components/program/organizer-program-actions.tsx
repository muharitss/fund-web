"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProgramStatus } from "@prisma/client";
import { ExternalLink, Newspaper, Pencil, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  reopenProgramAction,
  submitProgramAction,
  type OrganizerProgramActionState,
} from "@/features/programs/actions/organizer-program-actions";

const INITIAL_STATE: OrganizerProgramActionState = { status: "idle" };

export function OrganizerProgramActions({
  programId,
  slug,
  status,
  canManagePrograms = true,
  canManageUpdates = true,
}: {
  programId: string;
  slug: string;
  status: ProgramStatus;
  canManagePrograms?: boolean;
  canManageUpdates?: boolean;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [submitState, submitAction, submitPending] = useActionState(
    submitProgramAction,
    INITIAL_STATE,
  );
  const [reopenState, reopenAction, reopenPending] = useActionState(
    reopenProgramAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    const active = submitState.status !== "idle" ? submitState : reopenState;
    if (active.status === "success" && active.message) {
      showToast({ message: active.message, variant: "success" });
      router.refresh();
    } else if (active.status === "error" && active.message) {
      showToast({ message: active.message, variant: "error" });
    }
  }, [submitState, reopenState, router, showToast]);

  const canEdit =
    canManagePrograms &&
    (status === ProgramStatus.DRAFT || status === ProgramStatus.REJECTED);
  const canSubmit = canManagePrograms && status === ProgramStatus.DRAFT;
  const canReopen = canManagePrograms && status === ProgramStatus.REJECTED;
  const canViewPublic =
    status === ProgramStatus.ACTIVE || status === ProgramStatus.COMPLETED;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {canEdit && (
          <Link
            href={`/organizer/program/${programId}/edit`}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Edit Program</span>
          </Link>
        )}

        {canSubmit && (
          <form action={submitAction} className="flex-1">
            <input type="hidden" name="programId" value={programId} />
            <Button type="submit" fullWidth loading={submitPending}>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Ajukan Review</span>
            </Button>
          </form>
        )}

        {canReopen && (
          <form action={reopenAction} className="flex-1">
            <input type="hidden" name="programId" value={programId} />
            <Button type="submit" variant="outline" fullWidth loading={reopenPending}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Revisi ke Draft</span>
            </Button>
          </form>
        )}

        {canViewPublic && (
          <>
            {canManageUpdates && (
              <Link
                href={`/organizer/program/${programId}/kabar`}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                <Newspaper className="h-4 w-4" aria-hidden="true" />
                <span>Kelola Kabar</span>
              </Link>
            )}
            <Link
              href={`/program/${slug}`}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Lihat Publik</span>
            </Link>
          </>
        )}
      </div>

      {submitState.status === "error" && submitState.message && (
        <p className="text-xs text-danger">{submitState.message}</p>
      )}
    </div>
  );
}
