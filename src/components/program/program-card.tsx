import Link from "next/link";
import { ProgramStatus } from "@prisma/client";
import { SafeImage } from "@/components/shared/safe-image";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { PublicProgramCardItem } from "@/features/programs/services/types";
import {
  calculateProgramProgress,
  getRemainingDays,
} from "@/features/programs/utils/program-metrics";
import { formatRupiah } from "@/lib/utils/format";

export interface ProgramCardProps {
  program: PublicProgramCardItem;
}

export function ProgramCard({ program }: ProgramCardProps) {
  const progress = calculateProgramProgress(
    program.collectedAmount,
    program.targetAmount,
  );
  const remaining = getRemainingDays(program.endDate);
  const isCompleted = program.status === ProgramStatus.COMPLETED;

  return (
    <Link href={`/program/${program.slug}`} className="block">
      <Card
        padded={false}
        className="overflow-hidden transition-shadow hover:shadow-sm"
      >
        <div className="flex gap-3 p-3">
          <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-lg bg-slate-100">
            <SafeImage
              src={program.coverImageUrl}
              alt={program.title}
              fill
              sizes="112px"
              className="object-cover"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="primary" className="px-2 py-0 text-[10px]">
                  {program.category.name}
                </Badge>
                {isCompleted && (
                  <Badge variant="success" className="px-2 py-0 text-[10px]">
                    Selesai
                  </Badge>
                )}
              </div>
              <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900">
                {program.title}
              </h3>
            </div>

            <div className="space-y-1.5">
              <ProgressBar
                value={progress.collected}
                max={progress.target > 0 ? progress.target : 1}
                label={`Progres ${program.title}`}
              />
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="text-ink-500">Terkumpul </span>
                  <span className="font-semibold text-ink-900">
                    {formatRupiah(program.collectedAmount)}
                  </span>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-ink-500">
                  {isCompleted ? "Selesai" : remaining.label}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}
