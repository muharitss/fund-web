import Link from "next/link";
import { ProgramStatus } from "@prisma/client";
import { BadgeCheck } from "lucide-react";
import { SafeImage } from "@/components/shared/safe-image";
import { Badge } from "@/components/ui/badge";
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
    <Link
      href={`/program/${program.slug}`}
      className="block rounded-lg transition-colors active:bg-slate-100/70"
    >
      <div className="flex gap-3 bg-transparent py-3">
        <div className="relative aspect-[16/9] w-40 shrink-0 self-start overflow-hidden rounded-lg bg-slate-100">
          <SafeImage
            src={program.coverImageUrl}
            alt={program.title}
            fill
            sizes="160px"
            className="object-cover"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary" className="px-2 py-0 text-[10px]">
                {program.category.name}
              </Badge>
              {program.isUrgent && !isCompleted && (
                <Badge variant="danger" className="px-2 py-0 text-[10px]">
                  Mendesak
                </Badge>
              )}
              {isCompleted && (
                <Badge variant="success" className="px-2 py-0 text-[10px]">
                  Selesai
                </Badge>
              )}
            </div>
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900">
              {program.title}
            </h3>
            <p className="flex items-center gap-1 text-[11px] text-ink-500">
              <span className="truncate">
                {program.organizer?.name ?? "Pengelola Platform"}
              </span>
              {program.organizer?.isVerified && (
                <BadgeCheck
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-label="Penyelenggara terverifikasi"
                />
              )}
            </p>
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
    </Link>
  );
}
