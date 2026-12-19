"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ProgramCategoryType } from "@prisma/client";
import { Search, X } from "lucide-react";
import { startNavigationProgress } from "@/components/shared/navigation-progress";
import { PROGRAM_CATEGORY_LABELS } from "@/features/programs/utils/program-metrics";
import type {
  ProgramQuery,
  ProgramSortOption,
  ProgramStatusFilter,
} from "@/lib/validations/program-query";
import { cn } from "@/lib/utils/cn";

export interface ProgramTagOption {
  id: string;
  slug: string;
  name: string;
}

export interface ProgramFiltersProps {
  query: ProgramQuery;
  tags?: ProgramTagOption[];
}

const CATEGORY_OPTIONS: Array<{ value: ProgramCategoryType | ""; label: string }> = [
  { value: "", label: "Semua" },
  { value: ProgramCategoryType.AL_QURAN, label: PROGRAM_CATEGORY_LABELS.AL_QURAN },
  { value: ProgramCategoryType.SEDEKAH, label: PROGRAM_CATEGORY_LABELS.SEDEKAH },
  { value: ProgramCategoryType.WAKAF, label: PROGRAM_CATEGORY_LABELS.WAKAF },
  { value: ProgramCategoryType.ZAKAT, label: PROGRAM_CATEGORY_LABELS.ZAKAT },
];

const STATUS_OPTIONS: Array<{ value: ProgramStatusFilter; label: string }> = [
  { value: "aktif", label: "Aktif" },
  { value: "selesai", label: "Selesai" },
];

const SORT_OPTIONS: Array<{ value: ProgramSortOption; label: string }> = [
  { value: "terbaru", label: "Terbaru" },
  { value: "mendesak", label: "Mendesak" },
  { value: "terbanyak", label: "Terbanyak" },
];

export function ProgramFilters({ query, tags = [] }: ProgramFiltersProps) {
  const router = useRouter();
  const pathname = usePathname() ?? "/program";
  const [searchText, setSearchText] = useState(query.q ?? "");
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSearchText(query.q ?? "");
  }, [query.q]);

  const clearPendingDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const pushParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      clearPendingDebounce();
      const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
      );
      for (const [key, val] of Object.entries(updates)) {
        if (!val) {
          params.delete(key);
        } else {
          params.set(key, val);
        }
      }
      params.delete("halaman");
      const qs = params.toString();
      startNavigationProgress();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
    [clearPendingDebounce, pathname, router],
  );

  useEffect(() => {
    const trimmed = searchText.trim();
    const currentQ = query.q ?? "";
    if (trimmed === currentQ) return;
    if (trimmed.length === 1) return;

    clearPendingDebounce();
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      pushParams({ q: trimmed.length >= 2 ? trimmed : undefined });
    }, 400);

    return clearPendingDebounce;
  }, [clearPendingDebounce, pushParams, searchText, query.q]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Cari program atau lembaga (min. 2 huruf)..."
          aria-label="Cari program"
          className="min-h-11 w-full rounded-lg border border-border-subtle bg-white py-2.5 pr-10 pl-10 text-sm text-ink-900 placeholder:text-ink-500 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        {searchText && (
          <button
            type="button"
            onClick={() => {
              setSearchText("");
              pushParams({ q: undefined });
            }}
            aria-label="Hapus pencarian"
            className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter kategori program"
      >
        {CATEGORY_OPTIONS.map((option) => {
          const active = (query.kategori ?? "") === option.value;
          return (
            <button
              key={option.label}
              type="button"
              onClick={() =>
                pushParams({
                  kategori: option.value || undefined,
                })
              }
              aria-pressed={active}
              className={cn(
                "min-h-11 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div
        className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter mendesak dan kampanye tematik"
      >
        <button
          type="button"
          onClick={() =>
            pushParams({
              mendesak: query.mendesak ? undefined : "1",
            })
          }
          aria-pressed={Boolean(query.mendesak)}
          className={cn(
            "min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors",
            query.mendesak
              ? "border-red-600 bg-red-600 text-white"
              : "border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100/70",
          )}
        >
          Mendesak
        </button>
        {tags.map((tag) => {
          const active = query.tag === tag.slug;
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() =>
                pushParams({
                  tag: active ? undefined : tag.slug,
                })
              }
              aria-pressed={active}
              className={cn(
                "min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors",
                active
                  ? "border-amber-600 bg-amber-500 text-white"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              #{tag.name}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div
          className="inline-flex rounded-lg border border-border-subtle bg-white p-1"
          role="group"
          aria-label="Filter status program"
        >
          {STATUS_OPTIONS.map((opt) => {
            const active = query.status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  pushParams({
                    status: opt.value === "aktif" ? undefined : opt.value,
                  })
                }
                aria-pressed={active}
                className={cn(
                  "min-h-9 rounded-md px-3 text-xs font-semibold transition-colors",
                  active
                    ? "bg-primary-soft text-primary-hover"
                    : "text-ink-500 hover:text-ink-900",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-1.5 text-xs text-ink-500">
          <span className="sr-only">Urutkan program</span>
          <select
            aria-label="Urutkan program"
            value={query.urut}
            onChange={(e) =>
              pushParams({
                urut: e.target.value === "terbaru" ? undefined : e.target.value,
              })
            }
            className="min-h-11 rounded-lg border border-border-subtle bg-white px-3 text-xs font-medium text-ink-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
