"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { startNavigationProgress } from "@/components/shared/navigation-progress";
import type { PublicArticleCategory } from "@/features/articles/services/list-articles";
import type { ArticleQuery } from "@/lib/validations/article-query";
import { cn } from "@/lib/utils/cn";

export interface ArticleFiltersProps {
  query: ArticleQuery;
  categories: PublicArticleCategory[];
}

export function ArticleFilters({ query, categories }: ArticleFiltersProps) {
  const router = useRouter();
  const pathname = usePathname() ?? "/kabar";
  const searchParams = useSearchParams();
  const [searchText, setSearchText] = useState(query.q ?? "");

  useEffect(() => {
    setSearchText(query.q ?? "");
  }, [query.q]);

  function pushParams(updates: Record<string, string | undefined>) {
    const baseQuery =
      typeof window !== "undefined"
        ? window.location.search
        : searchParams.toString();
    const params = new URLSearchParams(baseQuery);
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
  }

  useEffect(() => {
    const trimmed = searchText.trim();
    const currentQ = query.q ?? "";
    if (trimmed === currentQ) return;
    if (trimmed.length === 1) return;

    const timer = setTimeout(() => {
      pushParams({ q: trimmed.length >= 2 ? trimmed : undefined });
    }, 400);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, query.q]);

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
          placeholder="Cari artikel atau kabar (min. 2 huruf)..."
          aria-label="Cari artikel"
          className="min-h-11 w-full rounded-lg border border-border-subtle bg-white py-2.5 pr-10 pl-10 text-sm text-ink-900 placeholder:text-ink-500 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        {searchText && (
          <button
            type="button"
            onClick={() => {
              setSearchText("");
              pushParams({ q: undefined });
            }}
            aria-label="Hapus pencarian artikel"
            className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter kategori artikel"
      >
        <button
          type="button"
          onClick={() => pushParams({ kategori: undefined })}
          aria-pressed={!query.kategori}
          className={cn(
            "min-h-11 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors",
            !query.kategori
              ? "border-primary bg-primary text-white"
              : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
          )}
        >
          Semua
        </button>
        {categories.map((cat) => {
          const active = query.kategori === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => pushParams({ kategori: cat.slug })}
              aria-pressed={active}
              className={cn(
                "min-h-11 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {cat.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
