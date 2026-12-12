"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createArticleCategoryAction,
  deleteArticleCategoryAction,
  updateArticleCategoryAction,
  type ArticleActionState,
} from "@/features/articles/actions/admin-article-actions";

const INITIAL_STATE: ArticleActionState = { status: "idle" };

export function ArticleCategoryManager({
  categories,
}: {
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    sortOrder: number;
    articleCount: number;
  }>;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    createArticleCategoryAction,
    INITIAL_STATE,
  );
  const [rowPending, startTransition] = useTransition();
  const [rowMessage, setRowMessage] = useState<string | null>(null);

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);

  return (
    <Card className="space-y-4">
      <h3 className="text-sm font-bold text-ink-900">Kategori Artikel</h3>

      <form action={formAction} className="flex flex-wrap items-end gap-2">
        <div className="min-w-[200px] flex-1">
          <Input label="Nama Kategori Baru" name="name" placeholder="Contoh: Edukasi Zakat" required />
        </div>
        <div className="w-28">
          <Input label="Urutan" name="sortOrder" type="number" defaultValue={0} min={0} />
        </div>
        <Button type="submit" size="sm" loading={isPending}>
          Tambah Kategori
        </Button>
      </form>

      {state.status !== "idle" && state.message && (
        <p className={state.status === "success" ? "text-xs text-emerald-700" : "text-xs text-danger"}>
          {state.message}
        </p>
      )}
      {rowMessage && <p className="text-xs text-ink-700">{rowMessage}</p>}

      <div className="divide-y divide-border-subtle text-xs">
        {categories.map((cat) => (
          <CategoryRow
            key={cat.id}
            category={cat}
            disabled={rowPending}
            onUpdate={(name, sortOrder) =>
              startTransition(async () => {
                const res = await updateArticleCategoryAction(cat.id, name, sortOrder);
                setRowMessage(res.message);
                if (res.ok) router.refresh();
              })
            }
            onDelete={() =>
              startTransition(async () => {
                const res = await deleteArticleCategoryAction(cat.id);
                setRowMessage(res.message);
                if (res.ok) router.refresh();
              })
            }
          />
        ))}
      </div>
    </Card>
  );
}

function CategoryRow({
  category,
  disabled,
  onUpdate,
  onDelete,
}: {
  category: { id: string; name: string; sortOrder: number; articleCount: number };
  disabled: boolean;
  onUpdate: (name: string, sortOrder: number) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(category.name);
  const [sortOrder, setSortOrder] = useState(category.sortOrder);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label={`Nama kategori ${category.name}`}
          className="min-h-9 rounded border border-border-subtle px-2 text-xs text-ink-900"
        />
        <input
          type="number"
          value={sortOrder}
          onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
          aria-label={`Urutan ${category.name}`}
          className="min-h-9 w-16 rounded border border-border-subtle px-2 text-xs text-ink-900"
        />
        <span className="text-ink-500">{category.articleCount} artikel</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled}
          onClick={() => onUpdate(name, sortOrder)}
        >
          Simpan
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled || category.articleCount > 0}
          aria-label={`Hapus ${category.name}`}
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
