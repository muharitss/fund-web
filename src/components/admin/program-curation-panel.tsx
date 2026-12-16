"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  saveCampaignTagAction,
  updateProgramCurationAction,
} from "@/features/programs/actions/admin-program-actions";

export interface CampaignTagOption {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
}

export function ProgramCurationEditor({
  programId,
  initialIsUrgent,
  initialHeroOrder,
  initialTagIds,
  allTags,
}: {
  programId: string;
  initialIsUrgent: boolean;
  initialHeroOrder: number | null;
  initialTagIds: string[];
  allTags: CampaignTagOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isUrgent, setIsUrgent] = useState(initialIsUrgent);
  const [heroOrderText, setHeroOrderText] = useState(
    initialHeroOrder !== null ? String(initialHeroOrder) : "",
  );
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(initialTagIds);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function toggleTag(tagId: string) {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
  }

  function handleSave() {
    setFeedback(null);
    const trimmed = heroOrderText.trim();
    const heroOrder = trimmed ? Number(trimmed) : null;
    if (heroOrder !== null && (!Number.isInteger(heroOrder) || heroOrder < 1 || heroOrder > 20)) {
      setFeedback({
        ok: false,
        message: "Urutan hero harus bilangan bulat 1–20 atau dikosongkan.",
      });
      return;
    }

    startTransition(async () => {
      const res = await updateProgramCurationAction({
        programId,
        isUrgent,
        heroOrder,
        tagIds: selectedTagIds,
      });
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-900">
          <input
            type="checkbox"
            checked={isUrgent}
            onChange={(e) => setIsUrgent(e.target.checked)}
            className="h-4 w-4 accent-red-600"
          />
          <span>Tandai sebagai Program Mendesak / Darurat</span>
        </label>

        <div className="w-48">
          <Input
            label="Pin Urutan Hero (1–20)"
            type="number"
            min={1}
            max={20}
            value={heroOrderText}
            onChange={(e) => setHeroOrderText(e.target.value)}
            placeholder="Kosongkan = otomatis"
          />
        </div>
      </div>

      {allTags.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-ink-700">
            Tag Kampanye Tematik
          </p>
          <div className="flex flex-wrap gap-2">
            {allTags.map((tag) => {
              const checked = selectedTagIds.includes(tag.id);
              return (
                <label
                  key={tag.id}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-slate-50 px-3 py-1.5 text-xs text-ink-900"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTag(tag.id)}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  <span>#{tag.name}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {feedback && (
        <p
          className={`text-xs font-medium ${
            feedback.ok ? "text-emerald-700" : "text-danger"
          }`}
        >
          {feedback.message}
        </p>
      )}

      <Button type="button" size="sm" loading={isPending} onClick={handleSave}>
        Simpan Kurasi &amp; Tag
      </Button>
    </div>
  );
}

export function CampaignTagManager({ tags }: { tags: CampaignTagOption[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await saveCampaignTagAction({
        name: name.trim(),
        isActive: true,
        sortOrder: tags.length,
      });
      setFeedback(res);
      if (res.ok) {
        setName("");
        router.refresh();
      }
    });
  }

  function handleToggle(tag: CampaignTagOption) {
    startTransition(async () => {
      const res = await saveCampaignTagAction({
        id: tag.id,
        name: tag.name,
        isActive: !tag.isActive,
        sortOrder: tag.sortOrder,
      });
      setFeedback(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-3 rounded-xl border border-border-subtle bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ink-900">
            Kampanye Tematik &amp; Tag
          </h3>
          <p className="text-xs text-ink-500">
            Kelola tag musiman seperti Ramadan, Qurban, Jumat Berkah, atau Tanggap Bencana.
          </p>
        </div>
        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama tag baru..."
            maxLength={40}
            aria-label="Nama tag kampanye baru"
          />
          <Button type="submit" size="sm" loading={isPending}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah</span>
          </Button>
        </form>
      </div>

      {tags.length === 0 ? (
        <p className="text-xs text-ink-500">Belum ada tag kampanye tematik.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              disabled={isPending}
              onClick={() => handleToggle(tag)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle px-3 py-1 text-xs font-medium hover:bg-slate-50"
            >
              <span>#{tag.name}</span>
              <Badge variant={tag.isActive ? "success" : "neutral"}>
                {tag.isActive ? "Aktif" : "Nonaktif"}
              </Badge>
            </button>
          ))}
        </div>
      )}

      {feedback && (
        <p
          className={`text-xs font-medium ${
            feedback.ok ? "text-emerald-700" : "text-danger"
          }`}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}
