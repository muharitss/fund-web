"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface BookmarkButtonProps {
  programId: string;
  programSlug: string;
  initialBookmarked: boolean;
  isAuthenticated: boolean;
}

export function BookmarkButton({
  programId,
  programSlug,
  initialBookmarked,
  isAuthenticated,
}: BookmarkButtonProps) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [pending, setPending] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);

  async function handleToggle() {
    if (!isAuthenticated) {
      setShowLoginPrompt((prev) => !prev);
      return;
    }
    if (pending) return;

    const prev = bookmarked;
    setBookmarked(!prev);
    setPending(true);

    try {
      const res = await fetch(
        `/api/programs/${encodeURIComponent(programId)}/bookmark`,
        { method: "POST" },
      );
      if (res.status === 401) {
        setBookmarked(prev);
        setShowLoginPrompt(true);
        return;
      }
      if (!res.ok) {
        setBookmarked(prev);
        return;
      }
      const data = (await res.json()) as { bookmarked?: boolean };
      if (typeof data.bookmarked === "boolean") {
        setBookmarked(data.bookmarked);
      }
    } catch {
      setBookmarked(prev);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleToggle}
        disabled={pending}
        aria-pressed={bookmarked}
        aria-label={bookmarked ? "Hapus dari tersimpan" : "Simpan program"}
        className={cn(
          "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
          bookmarked
            ? "border-emerald-200 bg-primary-soft text-primary-hover"
            : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
        )}
      >
        <Bookmark
          className={cn("h-4 w-4", bookmarked && "fill-current text-primary")}
          aria-hidden="true"
        />
        <span>{bookmarked ? "Tersimpan" : "Simpan"}</span>
      </button>

      {showLoginPrompt && (
        <div
          role="status"
          className="absolute right-0 z-20 mt-1.5 w-60 rounded-lg border border-border-subtle bg-white p-3 text-xs shadow-md"
        >
          <p className="text-ink-700">
            Masuk terlebih dahulu untuk menyimpan program ini ke akun Anda.
          </p>
          <Link
            href={`/masuk?callbackUrl=${encodeURIComponent(`/program/${programSlug}`)}`}
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-3 font-semibold text-white hover:bg-primary-hover"
          >
            Masuk Sekarang
          </Link>
        </div>
      )}
    </div>
  );
}
