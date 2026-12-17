import type { Metadata } from "next";
import Link from "next/link";
import { OrganizerType } from "@prisma/client";
import { AlertTriangle, Clock, FolderKanban, PlusCircle, ShieldCheck, Users, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PROGRAM_STATUS_META } from "@/config/program";
import { getOrganizerOperationalAlerts } from "@/features/organizers/services/get-organizer-alerts";
import { hasOrganizerPermission } from "@/features/organizers/services/organizer-members";
import { requireVerifiedOrganizerPage } from "@/features/organizers/services/require-organizer-page";
import { ORGANIZER_MEMBER_ROLE_LABELS } from "@/lib/validations/organizer-member";
import {
  getOrganizerDashboardSummary,
  listOrganizerPrograms,
} from "@/features/programs/services/list-organizer-programs";
import { OrganizerStatusBadge } from "@/components/program/organizer-status-badge";
import { formatRupiah } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard Organizer",
};

export default async function OrganizerDashboardPage() {
  const { organizer, memberRole, isOwner } = await requireVerifiedOrganizerPage("/organizer");
  const canManagePrograms = hasOrganizerPermission(memberRole, "MANAGE_PROGRAMS");
  const canViewFinance = hasOrganizerPermission(memberRole, "VIEW_FINANCE");
  const [summary, recentPrograms, alerts] = await Promise.all([
    getOrganizerDashboardSummary(organizer.id),
    listOrganizerPrograms(organizer.id, { page: 1, pageSize: 5 }),
    getOrganizerOperationalAlerts(organizer.id),
  ]);

  const visibleAlerts = alerts.filter((alert) => {
    if (alert.kind === "DOCUMENT_EXPIRY") return isOwner;
    if (alert.kind === "WITHDRAWAL_REPORT_OVERDUE") return canViewFinance;
    return true;
  });

  return (
    <div className="space-y-4 px-4 py-4">
      {visibleAlerts.length > 0 && (
        <div className="space-y-2" aria-label="Peringatan operasional organizer">
          {visibleAlerts.map((alert) => {
            const isDanger = alert.severity === "danger";
            return (
              <Card
                key={alert.id}
                className={
                  isDanger
                    ? "border-red-200 bg-red-50/70 p-3.5"
                    : "border-amber-200 bg-amber-50/70 p-3.5"
                }
              >
                <div className="flex items-start gap-2.5 text-xs">
                  {isDanger ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                  ) : (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-bold text-ink-900">{alert.title}</p>
                    <p className="text-ink-700">{alert.description}</p>
                    <Link
                      href={alert.actionUrl}
                      className="inline-flex min-h-8 items-center font-semibold text-primary hover:underline"
                    >
                      {alert.actionLabel} →
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <Card className="space-y-2 p-4">
        <p className="text-xs text-ink-500">
          Organizer Terverifikasi · {ORGANIZER_MEMBER_ROLE_LABELS[memberRole]}
        </p>
        <h2 className="text-base font-bold text-ink-900">{organizer.name}</h2>
        <div className="grid grid-cols-2 gap-2 pt-2">
          {canManagePrograms && (
            <Link
              href="/organizer/program/baru"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Buat Program</span>
            </Link>
          )}
          <Link
            href="/organizer/program"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-slate-50"
          >
            <FolderKanban className="h-4 w-4" aria-hidden="true" />
            <span>Semua Program</span>
          </Link>
        </div>
        {canViewFinance && (
          <Link
            href="/organizer/pencairan"
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-secondary px-3 text-xs font-semibold text-ink-900 hover:bg-slate-100"
          >
            <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isOwner ? "Ajukan & Pantau Pencairan Dana" : "Pantau Pencairan & LPJ"}
            </span>
          </Link>
        )}
        {organizer.type === OrganizerType.INSTITUTION && (
          <Link
            href="/organizer/tim"
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-slate-50"
          >
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{isOwner ? "Kelola Tim Operator Lembaga" : "Lihat Tim Operator"}</span>
          </Link>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card className="space-y-1 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-ink-500">
            <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Dana Terkumpul (PAID)</span>
          </div>
          <p className="text-base font-bold text-primary">
            {formatRupiah(summary.totalCollectedAmount)}
          </p>
        </Card>
        <Card className="space-y-1 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-ink-500">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Transaksi Donasi</span>
          </div>
          <p className="text-base font-bold text-ink-900">
            {summary.totalDonorCount} donatur
          </p>
        </Card>
      </div>

      <Card className="space-y-2.5 p-4">
        <h3 className="text-sm font-bold text-ink-900">
          Status Program ({summary.totalPrograms})
        </h3>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {(
            [
              "DRAFT",
              "PENDING",
              "APPROVED",
              "ACTIVE",
              "COMPLETED",
              "REJECTED",
              "SUSPENDED",
            ] as const
          ).map((st) => (
            <Link
              key={st}
              href={`/organizer/program?status=${st}`}
              className="flex items-center justify-between rounded-lg border border-border-subtle bg-secondary px-3 py-2 hover:bg-slate-100"
            >
              <span className="text-ink-700">{PROGRAM_STATUS_META[st].label}</span>
              <span className="font-bold text-ink-900">
                {summary.countsByStatus[st]}
              </span>
            </Link>
          ))}
        </div>
      </Card>

      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink-900">Program Terbaru</h3>
          <Link
            href="/organizer/program"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Lihat semua
          </Link>
        </div>

        {recentPrograms.items.length === 0 ? (
          <p className="text-xs text-ink-500">
            Anda belum memiliki program. Mulai buat draft program pertama Anda.
          </p>
        ) : (
          <ul className="space-y-2">
            {recentPrograms.items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/organizer/program/${item.id}`}
                  className="block rounded-lg border border-border-subtle p-3 hover:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-sm font-semibold text-ink-900">
                      {item.title}
                    </p>
                    <OrganizerStatusBadge status={item.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-500">
                    {formatRupiah(item.collectedAmount)} / {formatRupiah(item.targetAmount)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
