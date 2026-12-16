import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramStatus } from "@prisma/client";
import { AlertCircle, ArrowLeft, Megaphone, Users } from "lucide-react";
import { OrganizerDailyChart } from "@/components/program/organizer-daily-chart";
import { OrganizerProgramActions } from "@/components/program/organizer-program-actions";
import { OrganizerStatusBadge } from "@/components/program/organizer-status-badge";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { hasOrganizerPermission } from "@/features/organizers/services/organizer-members";
import { requireVerifiedOrganizerPage } from "@/features/organizers/services/require-organizer-page";
import { getOrganizerProgramStats } from "@/features/programs/services/get-program-stats";
import { calculateProgramProgress } from "@/features/programs/utils/program-metrics";
import { formatRelativeTime, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detail Program Organizer",
};

export default async function OrganizerProgramDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { organizer, memberRole } = await requireVerifiedOrganizerPage("/organizer/program");
  const canManagePrograms = hasOrganizerPermission(memberRole, "MANAGE_PROGRAMS");
  const canManageUpdates = hasOrganizerPermission(memberRole, "MANAGE_UPDATES");
  const { id } = await params;
  const stats = await getOrganizerProgramStats(organizer.id, id);
  if (!stats) {
    notFound();
  }

  const progress = calculateProgramProgress(
    stats.collectedAmount,
    stats.targetAmount,
  );

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/organizer/program"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-ink-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Program Saya</span>
      </Link>

      <Card className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-ink-500">{stats.categoryName}</p>
            <h2 className="text-base font-bold text-ink-900">{stats.title}</h2>
          </div>
          <OrganizerStatusBadge status={stats.status} />
        </div>

        {(stats.status === ProgramStatus.REJECTED ||
          stats.status === ProgramStatus.SUSPENDED) &&
          stats.rejectionReason && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  {stats.status === ProgramStatus.SUSPENDED
                    ? "Alasan Penangguhan"
                    : "Alasan Penolakan"}
                </p>
                <p>{stats.rejectionReason}</p>
              </div>
            </div>
          )}

        <OrganizerProgramActions
          programId={stats.id}
          slug={stats.slug}
          status={stats.status}
          canManagePrograms={canManagePrograms}
          canManageUpdates={canManageUpdates}
        />
      </Card>

      <Card className="space-y-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-xs text-ink-500">Terkumpul (PAID)</p>
            <p className="text-lg font-bold text-primary">
              {formatRupiah(stats.collectedAmount)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-ink-500">Target</p>
            <p className="text-sm font-semibold text-ink-900">
              {formatRupiah(stats.targetAmount)}
            </p>
          </div>
        </div>

        <ProgressBar
          value={progress.collected}
          max={progress.target > 0 ? progress.target : 1}
          label={`Progres ${stats.title}`}
        />

        <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
          <div className="rounded-lg bg-secondary p-2.5">
            <p className="flex items-center gap-1 text-ink-500">
              <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Donatur PAID</span>
            </p>
            <p className="mt-0.5 font-bold text-ink-900">{stats.donorCount}</p>
          </div>
          <div className="rounded-lg bg-secondary p-2.5">
            <p className="flex items-center gap-1 text-ink-500">
              <Megaphone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Via Fundraiser</span>
            </p>
            <p className="mt-0.5 font-bold text-ink-900">
              {formatRupiah(stats.fundraiserAttributedAmount)} ({stats.fundraiserAttributedCount})
            </p>
          </div>
        </div>

        <OrganizerDailyChart buckets={stats.dailyDonations} />
      </Card>

      <Card className="space-y-2.5 p-4">
        <h3 className="text-sm font-bold text-ink-900">Donatur Terbaru</h3>
        {stats.recentDonors.length === 0 ? (
          <p className="text-xs text-ink-500">Belum ada donasi berhasil.</p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {stats.recentDonors.map((donor) => (
              <li
                key={donor.id}
                className="flex items-center justify-between gap-2 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink-900">
                    {donor.donorName}
                  </p>
                  <p className="text-[11px] text-ink-500">
                    {formatRelativeTime(donor.createdAt)}
                  </p>
                </div>
                <span className="shrink-0 font-bold text-primary">
                  {formatRupiah(donor.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
