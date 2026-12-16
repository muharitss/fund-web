"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { startNavigationProgress } from "@/components/shared/navigation-progress";

export interface HistorySearchProps {
  initialQuery?: string;
}

export function HistorySearch({ initialQuery = "" }: HistorySearchProps) {
  const router = useRouter();
  const pathname = usePathname() ?? "/akun/riwayat";
  const searchParams = useSearchParams();
  const [searchText, setSearchText] = useState(initialQuery);

  useEffect(() => {
    setSearchText(initialQuery);
  }, [initialQuery]);

  function pushSearch(value: string | undefined) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value) {
      params.delete("q");
    } else {
      params.set("q", value);
    }
    params.delete("halaman");
    const qs = params.toString();
    startNavigationProgress();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === initialQuery) return;
    if (trimmed.length === 1) return;

    const timer = setTimeout(() => {
      pushSearch(trimmed.length >= 2 ? trimmed : undefined);
    }, 400);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, initialQuery]);

  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500"
        aria-hidden="true"
      />
      <input
        type="search"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        placeholder="Cari nama program atau order ID (min. 2 huruf)..."
        aria-label="Cari riwayat transaksi"
        className="min-h-11 w-full rounded-lg border border-border-subtle bg-white py-2.5 pr-11 pl-10 text-sm text-ink-900 placeholder:text-ink-500 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
      {searchText && (
        <button
          type="button"
          onClick={() => {
            setSearchText("");
            pushSearch(undefined);
          }}
          aria-label="Hapus pencarian riwayat"
          className="absolute top-1/2 right-1 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-ink-500 hover:bg-slate-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
