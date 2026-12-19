import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Bookmark,
  Building2,
  History,
  Megaphone,
  Search,
} from "lucide-react";
import { DonationSummaryCard } from "@/components/account/donation-summary-card";
import { NotificationsCard } from "@/components/account/notifications-card";
import { RecentActivity } from "@/components/account/recent-activity";
import { Card } from "@/components/ui/card";
import type { FundraiserAccountRoleContext } from "@/features/account/services/get-account-role-context";
import type { RecentActivityItem } from "@/features/account/services/get-recent-activity";
import type { UserDonationSummary } from "@/features/donations/services/get-user-summary";
import type { UserNotificationItem } from "@/features/notifications/services/notifications";
import { formatRupiah } from "@/lib/utils/format";

export interface FundraiserAccountViewProps {
  context: FundraiserAccountRoleContext;
  notifications: UserNotificationItem[];
  unreadCount: number;
  summary: UserDonationSummary;
  recentActivity: RecentActivityItem[];
}

export function FundraiserAccountView({
  context,
  notifications,
  unreadCount,
  summary,
  recentActivity,
}: FundraiserAccountViewProps) {
  const { dashboard } = context;

  return (
    <div className="space-y-5">
      {dashboard ? (
        <Card className="space-y-3 border-emerald-200 bg-gradient-to-br from-emerald-600 to-emerald-700 p-4 text-white shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-medium text-emerald-100">
                Performa Relawan Fundraiser
              </p>
              <h2 className="truncate text-base font-bold text-white">
                {dashboard.profile.displayName}
              </h2>
            </div>
            <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
              Kode: {dashboard.profile.referralCode}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-white/20 pt-3 text-xs">
            <div className="min-w-0">
              <p className="text-emerald-100">Dana Teratribusi</p>
              <p className="mt-0.5 truncate text-sm font-bold text-white">
                {formatRupiah(dashboard.totalPaidAmount)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-emerald-100">Donatur</p>
              <p className="mt-0.5 text-sm font-bold text-white">
                {dashboard.totalPaidDonors}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-emerald-100">Klik Tautan</p>
              <p className="mt-0.5 text-sm font-bold text-white">
                {dashboard.totalClicks}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-emerald-100">Kampanye Aktif</p>
              <p className="mt-0.5 text-sm font-bold text-white">
                {dashboard.referrals.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link
              href="/akun/fundraiser"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-white px-3 text-center text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
            >
              <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Kelola Kampanye</span>
            </Link>
            <Link
              href="/program"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-white/15 px-3 text-center text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Cari Program</span>
            </Link>
          </div>
        </Card>
      ) : context.isInactiveProfile ? (
        <Card className="space-y-3 border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-ink-900">
                Akses Fundraiser Nonaktif
              </h2>
              <p className="text-xs leading-relaxed text-ink-700">
                Akses relawan fundraiser Anda sedang dinonaktifkan oleh admin.
                Tautan referral dan kampanye personal sementara tidak aktif.
              </p>
            </div>
          </div>
          <Link
            href="/akun/fundraiser"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-amber-50"
          >
            <span>Lihat Status Fundraiser</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Card>
      ) : null}

      <NotificationsCard items={notifications} unreadCount={unreadCount} />

      <section aria-labelledby="heading-pribadi-fundraiser" className="space-y-3">
        <h2
          id="heading-pribadi-fundraiser"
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

      {context.pendingTeamInviteCount > 0 ? (
        <Link
          href="/organizer/tim"
          className="flex min-h-11 items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-emerald-100/70"
        >
          <span>Undangan Tim Organizer ({context.pendingTeamInviteCount})</span>
          <span className="text-xs font-medium text-primary">Tinjau →</span>
        </Link>
      ) : context.organizerProfileStatus ? (
        <Link
          href="/organizer/profil"
          className="flex min-h-11 items-center justify-between rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm font-semibold text-ink-900 hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-2.5">
            <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Status Verifikasi Organizer</span>
          </span>
          <span className="text-xs font-medium text-primary">Lihat →</span>
        </Link>
      ) : (
        <Card className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold text-ink-900">
              Ingin menggalang dana sebagai lembaga?
            </p>
            <p className="text-[11px] text-ink-500">
              Ajukan akun organizer terverifikasi untuk membuat program sendiri.
            </p>
          </div>
          <Link
            href="/organizer/daftar"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-white px-3 text-xs font-semibold text-ink-900 hover:bg-slate-50"
          >
            Daftar Organizer
          </Link>
        </Card>
      )}
    </div>
  );
}
