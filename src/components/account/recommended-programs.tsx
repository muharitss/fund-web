import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { SafeImage } from "@/components/shared/safe-image";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { RecommendedProgramItem } from "@/features/programs/services/get-recommendations";
import {
  calculateProgramProgress,
  getRemainingDays,
} from "@/features/programs/utils/program-metrics";
import { formatRupiah } from "@/lib/utils/format";

export interface RecommendedProgramsProps {
  items: RecommendedProgramItem[];
}

export function RecommendedPrograms({ items }: RecommendedProgramsProps) {
  return (
    <section aria-labelledby="heading-rekomendasi-program" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="heading-rekomendasi-program"
          className="text-base font-bold text-ink-900"
        >
          Rekomendasi Program
        </h2>
        <Link
          href="/program"
          className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
        >
          <span>Lihat semua</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Belum ada rekomendasi program"
          description="Program aktif yang sesuai akan tampil di sini."
          icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
        />
      ) : (
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((program) => {
            const progress = calculateProgramProgress(
              program.collectedAmount,
              program.targetAmount,
            );
            const remaining = getRemainingDays(program.endDate);

            return (
              <Link
                key={program.id}
                href={`/program/${program.slug}`}
                className="w-[250px] shrink-0 snap-start"
              >
                <Card
                  padded={false}
                  className="h-full overflow-hidden transition-shadow hover:shadow-sm"
                >
                  <div className="relative aspect-[16/9] w-full bg-slate-100">
                    <SafeImage
                      src={program.coverImageUrl}
                      alt={program.title}
                      fill
                      sizes="250px"
                      className="object-cover"
                    />
                  </div>
                  <div className="space-y-2 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {program.reasonLabel && (
                        <Badge
                          variant={
                            program.reasonLabel === "Mendesak"
                              ? "warning"
                              : "primary"
                          }
                          className="px-2 py-0 text-[10px]"
                        >
                          {program.reasonLabel}
                        </Badge>
                      )}
                      <Badge variant="neutral" className="px-2 py-0 text-[10px]">
                        {program.category.name}
                      </Badge>
                    </div>

                    <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-ink-900">
                      {program.title}
                    </h3>

                    <div className="space-y-1.5">
                      <ProgressBar
                        value={progress.collected}
                        max={progress.target > 0 ? progress.target : 1}
                        label={`Progres ${program.title}`}
                      />
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-semibold text-ink-900">
                          {formatRupiah(program.collectedAmount)}
                        </span>
                        <span className="shrink-0 text-ink-500">
                          {remaining.label}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
