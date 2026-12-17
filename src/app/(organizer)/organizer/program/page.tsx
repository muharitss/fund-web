import type { Metadata } from "next";
import Link from "next/link";
import { ProgramStatus } from "@prisma/client";
import { PlusCircle } from "lucide-react";
import { OrganizerStatusBadge } from "@/components/program/organizer-status-badge";
import { UrlPagination } from "@/components/shared/url-pagination";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress-bar";
import { PROGRAM_STATUS_META } from "@/config/program";
import { hasOrganizerPermission } from "@/features/organizers/services/organizer-members";
import { requireVerifiedOrganizerPage } from "@/features/organizers/services/require-organizer-page";
import { listOrganizerPrograms } from "@/features/programs/services/list-organizer-programs";
import { calculateProgramProgress } from "@/features/programs/utils/program-metrics";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Daftar Program Organizer",
};

const FILTER_STATUSES: Array<{ value: string; label: string }> = [
  { value: "", label: "Semua" },
  { value: ProgramStatus.DRAFT, label: PROGRAM_STATUS_META.DRAFT.label },
  { value: ProgramStatus.PENDING, label: PROGRAM_STATUS_META.PENDING.label },
  { value: ProgramStatus.APPROVED, label: PROGRAM_STATUS_META.APPROVED.label },
  { value: ProgramStatus.ACTIVE, label: PROGRAM_STATUS_META.ACTIVE.label },
  { value: ProgramStatus.COMPLETED, label: PROGRAM_STATUS_META.COMPLETED.label },
  { value: ProgramStatus.REJECTED, label: PROGRAM_STATUS_META.REJECTED.label },
  { value: ProgramStatus.SUSPENDED, label: PROGRAM_STATUS_META.SUSPENDED.label },
];

export default async function OrganizerProgramsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { organizer, memberRole } = await requireVerifiedOrganizerPage("/organizer/program");
  const canManagePrograms = hasOrganizerPermission(memberRole, "MANAGE_PROGRAMS");
  const raw = await searchParams;
  const rawStatus = Array.isArray(raw.status) ? raw.status[0] : raw.status;
  const rawPage = Array.isArray(raw.halaman) ? raw.halaman[0] : raw.halaman;
  const statusFilter =
    rawStatus && rawStatus in ProgramStatus
      ? (rawStatus as ProgramStatus)
      : undefined;
  const page = Math.max(1, Number.parseInt(rawPage ?? "1", 10) || 1);

  const list = await listOrganizerPrograms(organizer.id, {
    status: statusFilter,
    page,
    pageSize: 10,
  });

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-ink-900">Program Saya</h2>
        {canManagePrograms && (
          <Link
            href="/organizer/program/baru"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Baru</span>
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_STATUSES.map((opt) => {
          const active = (statusFilter ?? "") === opt.value;
          return (
            <Link
              key={opt.label}
              href={
                opt.value
                  ? `/organizer/program?status=${opt.value}`
                  : "/organizer/program"
              }
              className={`inline-flex min-h-9 items-center rounded-lg px-2.5 text-xs font-semibold ${
                active
                  ? "bg-primary text-white"
                  : "border border-border-subtle bg-white text-ink-700 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </Link>
          );
        })}
      </div>

      {list.items.length === 0 ? (
        <EmptyState
          title="Belum ada program"
          description="Belum ada program pada kategori status ini."
        />
      ) : (
        <div className="space-y-3">
          {list.items.map((item) => {
            const progress = calculateProgramProgress(
              item.collectedAmount,
              item.targetAmount,
            );
            return (
              <Link
                key={item.id}
                href={`/organizer/program/${item.id}`}
                className="block"
              >
                <Card className="space-y-2.5 p-3.5 hover:border-emerald-300">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink-500">{item.categoryName}</p>
                      <h3 className="line-clamp-2 text-sm font-bold text-ink-900">
                        {item.title}
                      </h3>
                    </div>
                    <OrganizerStatusBadge status={item.status} />
                  </div>
                  <ProgressBar
                    value={progress.collected}
                    max={progress.target > 0 ? progress.target : 1}
                    label={`Progres ${item.title}`}
                  />
                  <div className="flex items-center justify-between text-xs text-ink-500">
                    <span className="font-semibold text-primary">
                      {formatRupiah(item.collectedAmount)}
                    </span>
                    <span>
                      {item.donorCount} donatur · {formatDate(item.createdAt, "short")}
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {list.totalPages > 1 && (
        <UrlPagination
          page={list.page}
          totalPages={list.totalPages}
          paramName="halaman"
        />
      )}
    </div>
  );
}
