"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArticleStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  toggleArticleArchiveAction,
  toggleArticlePublishAction,
} from "@/features/articles/actions/admin-article-actions";

export function ArticleRowActions({
  articleId,
  status,
  isArchived,
}: {
  articleId: string;
  status: ArticleStatus;
  isArchived: boolean;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link
        href={`/admin/artikel/${articleId}/edit`}
        className="inline-flex min-h-8 items-center rounded border border-border-subtle px-2.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
      >
        Edit
      </Link>
      {!isArchived && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              const res = await toggleArticlePublishAction(
                articleId,
                status !== ArticleStatus.PUBLISHED,
              );
              showToast({
                message: res.message,
                variant: res.ok ? "success" : "error",
              });
              if (res.ok) router.refresh();
            })
          }
        >
          {status === ArticleStatus.PUBLISHED ? "Unpublish" : "Terbitkan"}
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const res = await toggleArticleArchiveAction(articleId, !isArchived);
            showToast({
              message: res.message,
              variant: res.ok ? "success" : "error",
            });
            if (res.ok) router.refresh();
          })
        }
      >
        {isArchived ? "Pulihkan" : "Arsipkan"}
      </Button>
    </div>
  );
}
