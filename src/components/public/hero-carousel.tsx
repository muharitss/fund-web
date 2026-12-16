"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SafeImage } from "@/components/shared/safe-image";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import type { PublicProgramCardItem } from "@/features/programs/services/types";
import { calculateProgramProgress } from "@/features/programs/utils/program-metrics";
import { formatRupiah } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export interface HeroCarouselProps {
  programs: PublicProgramCardItem[];
}

export function HeroCarousel({ programs }: HeroCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (programs.length <= 1 || isPaused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setTimeout(() => {
      const container = scrollRef.current;
      if (!container) return;
      const nextIndex = (activeIndex + 1) % programs.length;
      container.scrollTo({
        left: nextIndex * container.clientWidth,
        behavior: "smooth",
      });
      setActiveIndex(nextIndex);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [activeIndex, isPaused, programs.length]);

  if (programs.length === 0) {
    return (
      <div className="px-4 pt-4">
        <EmptyState
          title="Belum ada program pilihan"
          description="Program kebaikan terbaru akan tampil di sini setelah dipublikasikan."
        />
      </div>
    );
  }

  function goToSlide(index: number) {
    const container = scrollRef.current;
    if (!container) return;
    const bounded = Math.max(0, Math.min(programs.length - 1, index));
    container.scrollTo({
      left: bounded * container.clientWidth,
      behavior: "smooth",
    });
    setActiveIndex(bounded);
  }

  function handleScroll() {
    const container = scrollRef.current;
    if (!container || container.clientWidth === 0) return;
    const nextIndex = Math.round(container.scrollLeft / container.clientWidth);
    if (nextIndex !== activeIndex) {
      setActiveIndex(Math.max(0, Math.min(programs.length - 1, nextIndex)));
    }
  }

  return (
    <div className="space-y-2.5">
      <div
        className="relative overflow-hidden"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
        onTouchCancel={() => setIsPaused(false)}
      >
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {programs.map((program) => {
            const progress = calculateProgramProgress(
              program.collectedAmount,
              program.targetAmount,
            );
            return (
              <Link
                key={program.id}
                href={`/program/${program.slug}`}
                className="relative w-full shrink-0 snap-start transition-opacity active:opacity-95"
              >
                <div className="relative aspect-[16/9] w-full bg-slate-100">
                  <SafeImage
                    src={program.coverImageUrl}
                    alt={program.title}
                    fill
                    sizes="(max-width: 480px) 100vw, 480px"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 space-y-1 p-4 text-white">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="primary"
                        className="border-white/20 bg-primary/90 text-white"
                      >
                        {program.category.name}
                      </Badge>
                      {program.isUrgent && (
                        <Badge
                          variant="danger"
                          className="border-red-400/40 bg-red-600/95 text-white"
                        >
                          Mendesak
                        </Badge>
                      )}
                    </div>
                    <h2 className="line-clamp-2 text-base font-bold leading-snug">
                      {program.title}
                    </h2>
                    <div className="flex items-center justify-between text-xs text-slate-100">
                      <span>Terkumpul {formatRupiah(program.collectedAmount)}</span>
                      <span className="font-semibold">{progress.percent}%</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {programs.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => goToSlide(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Slide sebelumnya"
              className="absolute top-1/2 left-2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink-900 shadow-xs backdrop-blur-xs disabled:opacity-40"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => goToSlide(activeIndex + 1)}
              disabled={activeIndex === programs.length - 1}
              aria-label="Slide berikutnya"
              className="absolute top-1/2 right-2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink-900 shadow-xs backdrop-blur-xs disabled:opacity-40"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {programs.length > 1 && (
        <div
          className="flex items-center justify-center gap-1.5"
          aria-label="Indikator slide program"
        >
          {programs.map((program, idx) => (
            <button
              key={program.id}
              type="button"
              onClick={() => goToSlide(idx)}
              aria-label={`Pilih slide ${idx + 1}`}
              aria-current={idx === activeIndex ? "true" : undefined}
              className={cn(
                "h-2 rounded-full transition-all",
                idx === activeIndex ? "w-5 bg-primary" : "w-2 bg-slate-300",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
