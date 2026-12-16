"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface AmenButtonProps {
  prayerId: string;
  initialCount: number;
  initialAmened?: boolean;
}

export function AmenButton({
  prayerId,
  initialCount,
  initialAmened = false,
}: AmenButtonProps) {
  const [amened, setAmened] = useState(initialAmened);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);

  async function handleToggle() {
    if (pending) return;
    const prevAmened = amened;
    const prevCount = count;
    const nextAmened = !prevAmened;
    setAmened(nextAmened);
    setCount(Math.max(0, prevCount + (nextAmened ? 1 : -1)));
    setPending(true);

    try {
      const res = await fetch(
        `/api/prayers/${encodeURIComponent(prayerId)}/amen`,
        { method: "POST" },
      );
      if (!res.ok) {
        setAmened(prevAmened);
        setCount(prevCount);
        return;
      }
      const data = (await res.json()) as {
        amened?: boolean;
        amenCount?: number;
      };
      if (typeof data.amened === "boolean") setAmened(data.amened);
      if (typeof data.amenCount === "number") setCount(data.amenCount);
    } catch {
      setAmened(prevAmened);
      setCount(prevCount);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={pending}
      aria-pressed={amened}
      aria-label={amened ? "Batalkan Aamiin" : "Aamiinkan doa ini"}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
        amened
          ? "border-emerald-200 bg-primary-soft text-primary-hover"
          : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
      )}
    >
      <Heart
        className={cn("h-3.5 w-3.5", amened && "fill-current text-primary")}
        aria-hidden="true"
      />
      <span>Aamiin</span>
      {count > 0 && <span className="tabular-nums">({count})</span>}
    </button>
  );
}
