"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AIKnowledgeStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  archiveKnowledgeEntryAction,
  publishKnowledgeEntryAction,
} from "@/features/ai-assistant/actions/knowledge-actions";

export function AIKnowledgeRowActions({
  id,
  status,
}: {
  id: string;
  status: AIKnowledgeStatus;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1.5">
        <Link
          href={`/admin/knowledge-base/${id}`}
          className="inline-flex min-h-8 items-center rounded border border-border-subtle px-2.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
        >
          Edit
        </Link>
        {status !== AIKnowledgeStatus.PUBLISHED && (
          <Button
            type="button"
            size="sm"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await publishKnowledgeEntryAction(id);
                if (!res.ok) setErr(res.message);
                else {
                  setErr(null);
                  router.refresh();
                }
              })
            }
          >
            Terbitkan
          </Button>
        )}
        {status !== AIKnowledgeStatus.ARCHIVED && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await archiveKnowledgeEntryAction(id);
                if (!res.ok) setErr(res.message);
                else {
                  setErr(null);
                  router.refresh();
                }
              })
            }
          >
            Arsipkan
          </Button>
        )}
      </div>
      {err && <p className="text-[11px] text-danger">{err}</p>}
    </div>
  );
}
