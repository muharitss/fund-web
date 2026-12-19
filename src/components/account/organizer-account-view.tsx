import Link from "next/link";
import { OrganizerType, VerificationStatus } from "@prisma/client";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Bookmark,
  Building2,
  Clock,
  FolderKanban,
  History,
  Megaphone,
  PlusCircle,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { DonationSummaryCard } from "@/components/account/donation-summary-card";
import { NotificationsCard } from "@/components/account/notifications-card";
import { RecentActivity } from "@/components/account/recent-activity";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { OrganizerAccountRoleContext } from "@/features/account/services/get-account-role-context";
import type { RecentActivityItem } from "@/features/account/services/get-recent-activity";
import type { UserDonationSummary } from "@/features/donations/services/get-user-summary";
import type { UserNotificationItem } from "@/features/notifications/services/notifications";
import { formatRupiah } from "@/lib/utils/format";
import { ORGANIZER_MEMBER_ROLE_LABELS } from "@/lib/validations/organizer-member";

const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; variant: BadgeVariant; description: string }
> = {
  DRAFT: {
    label: "Draft",
    variant: "neutral",
    description: "Lengkapi profil lembaga dan unggah dokumen untuk diverifikasi.",
  },
  SUBMITTED: {
    label: "Menunggu Verifikasi",
    variant: "warning",
    description: "Tim admin sedang meninjau profil dan dokumen verifikasi Anda.",
  },
  APPROVED: {
    label: "Terverifikasi",
    variant: "success",
    description: "Profil organizer Anda telah aktif dan siap mengelola program.",
  },
  REJECTED: {
    label: "Perlu Perbaikan",
    variant: "danger",
    description: "Silakan perbaiki profil/dokumen sesuai catatan admin lalu ajukan ulang.",
  },
};

export interface OrganizerAccountViewProps {
  context: OrganizerAccountRoleContext;
  notifications: UserNotificationItem[];
  unreadCount: number;
  summary: UserDonationSummary;
  recentActivity: RecentActivityItem[];
}

export function OrganizerAccountView({
  context,
  notifications,
  unreadCount,
  summary,
  recentActivity,
}: OrganizerAccountViewProps) {
  const { access, ownProfile, permissions, alerts } = context;
  const topAlert = alerts[0] ?? null;

  return (
    <div className="space-y-5">
      {access && context.summary ? (
        <>
          <Card className="space-y-3 border-emerald-200 bg-gradient-to-br from-emerald-600 to-emerald-700 p-4 text-white shadow-sm">
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-emerald-100">
                Organizer Terverifikasi ·{" "}
                {ORGANIZER_MEMBER_ROLE_LABELS[access.memberRole]}
              </p>
              <h2 className="truncate text-base font-bold text-white">
                {access.organizerName}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-white/20 pt-3 text-xs">
              <div className="min-w-0">
                <p className="text-emerald-100">Dana Terkumpul (PAID)</p>
                <p className="mt-0.5 truncate text-sm font-bold text-white">
                  {formatRupiah(context.summary.totalCollectedAmount)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-emerald-100">Program Aktif</p>
                <p className="mt-0.5 truncate text-sm font-bold text-white">
                  {context.summary.countsByStatus.ACTIVE} ·{" "}
                  {context.summary.totalDonorCount} donatur
                </p>
              </div>
            </div>

            <Link
              href="/organizer"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
            >
              <span>Buka Dashboard Organizer</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Card>

          {topAlert && (
            <Card
              className={
                topAlert.severity === "danger"
                  ? "border-red-200 bg-red-50/70 p-3.5"
                  : "border-amber-200 bg-amber-50/70 p-3.5"
              }
            >
              <div className="flex items-start gap-2.5 text-xs">
                {topAlert.severity === "danger" ? (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                    aria-hidden="true"
                  />
                ) : (
                  <Clock
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-bold text-ink-900">{topAlert.title}</p>
                  <p className="text-ink-700">{topAlert.description}</p>
                  <Link
                    href={topAlert.actionUrl}
                    className="inline-flex min-h-8 items-center font-semibold text-primary hover:underline"
                  >
                    {topAlert.actionLabel} →
                  </Link>
                </div>
              </div>
            </Card>
          )}

          <section aria-labelledby="heading-aksi-organizer" className="space-y-2.5">
            <h2
              id="heading-aksi-organizer"
              className="text-base font-bold text-ink-900"
            >
              Aksi Cepat Organizer
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {permissions.canManagePrograms && (
                <>
                  <Link
                    href="/organizer/program/baru"
                    className="flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-primary-soft/60 px-3 py-2.5 text-xs font-semibold text-primary-hover hover:bg-emerald-100/70"
                  >
                    <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">Buat Program</span>
                  </Link>
                  <Link
                    href="/organizer/program"
                    className="flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-white px-3 py-2.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
                  >
                    <FolderKanban
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate">Kelola Program</span>
                  </Link>
                </>
              )}
              {permissions.canViewFinance && (
                <Link
                  href="/organizer/pencairan"
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-white px-3 py-2.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
                >
                  <Wallet
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Pencairan &amp; LPJ</span>
                </Link>
              )}
              {permissions.isOwner && (
                <Link
                  href="/organizer/profil"
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-white px-3 py-2.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
                >
                  <Building2
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Profil &amp; Dokumen</span>
                </Link>
              )}
              {access.organizerType === OrganizerType.INSTITUTION && (
                <Link
                  href="/organizer/tim"
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-white px-3 py-2.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
                >
                  <Users
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">Tim Operator</span>
                </Link>
              )}
            </div>
          </section>

          {context.hasActiveFundraiser && (
            <Link
              href="/akun/fundraiser"
              className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-2.5">
                <Megaphone className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Dashboard Fundraiser</span>
              </span>
              <span className="text-xs font-medium text-primary">Buka →</span>
            </Link>
          )}
        </>
      ) : (
        <Card className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium text-ink-500">
                Status Verifikasi Organizer
              </p>
              <h2 className="truncate text-base font-bold text-ink-900">
                {ownProfile?.name ?? "Pendaftaran Organizer"}
              </h2>
            </div>
            {ownProfile && (
              <Badge
                variant={
                  VERIFICATION_STATUS_META[ownProfile.verificationStatus].variant
                }
                className="shrink-0"
              >
                {VERIFICATION_STATUS_META[ownProfile.verificationStatus].label}
              </Badge>
            )}
          </div>
          <p className="text-xs leading-relaxed text-ink-700">
            {ownProfile
              ? VERIFICATION_STATUS_META[ownProfile.verificationStatus].description
              : "Lengkapi data profil dan dokumen verifikasi untuk mengaktifkan akun organizer Anda."}
          </p>
          {ownProfile?.verificationStatus === VerificationStatus.REJECTED &&
            ownProfile.rejectionReason && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <p className="font-semibold">Catatan Admin:</p>
                <p className="mt-0.5">{ownProfile.rejectionReason}</p>
              </div>
            )}
          <Link
            href={ownProfile ? "/organizer/profil" : "/organizer/daftar"}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>
              {ownProfile
                ? "Kelola Profil & Dokumen"
                : "Lengkapi Pendaftaran Organizer"}
            </span>
          </Link>
        </Card>
      )}

      {context.pendingTeamInviteCount > 0 && (
        <Link
          href="/organizer/tim"
          className="flex min-h-11 items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-emerald-100/70"
        >
          <span>Undangan Tim Operator ({context.pendingTeamInviteCount})</span>
          <span className="text-xs font-medium text-primary">Tinjau →</span>
        </Link>
      )}

      <NotificationsCard items={notifications} unreadCount={unreadCount} />

      <section aria-labelledby="heading-pribadi-organizer" className="space-y-3">
        <h2
          id="heading-pribadi-organizer"
          className="text-base font-bold text-ink-900"
        >
          Aktivitas Kebaikan Pribadi
        </h2>
        <DonationSummaryCard summary={summary} />
        <div className="space-y-2">
          <Link
            href="/akun/riwayat"
            className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
          >
            <span className="inline-flex items-center gap-2.5">
              <History className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Riwayat Transaksi</span>
            </span>
            <span className="text-xs font-medium text-primary">Lihat →</span>
          </Link>
          <Link
            href="/akun/tersimpan"
            className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
          >
            <span className="inline-flex items-center gap-2.5">
              <Bookmark className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Program Tersimpan</span>
            </span>
            <span className="text-xs font-medium text-primary">Lihat →</span>
          </Link>
          <Link
            href="/akun/pengingat"
            className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
          >
            <span className="inline-flex items-center gap-2.5">
              <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Pengingat Sedekah &amp; Haul Zakat</span>
            </span>
            <span className="text-xs font-medium text-primary">Atur →</span>
          </Link>
        </div>
        <RecentActivity items={recentActivity} />
      </section>
    </div>
  );
}
