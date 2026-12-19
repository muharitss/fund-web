import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Bookmark,
  Bot,
  Building2,
  Calculator,
  FileText,
  Flag,
  FolderKanban,
  HandHeart,
  HeartHandshake,
  History,
  LayoutDashboard,
  Megaphone,
  MessageSquareHeart,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { NotificationsCard } from "@/components/account/notifications-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { AdminNavIconKey } from "@/config/admin-navigation";
import type { AdminAccountRoleContext } from "@/features/account/services/get-account-role-context";
import type { UserDonationSummary } from "@/features/donations/services/get-user-summary";
import type { UserNotificationItem } from "@/features/notifications/services/notifications";
import { formatRupiah } from "@/lib/utils/format";

const ADMIN_ICON_MAP: Record<AdminNavIconKey, LucideIcon> = {
  overview: LayoutDashboard,
  program: FolderKanban,
  donation: HeartHandshake,
  zakat: HandHeart,
  "zakat-config": Calculator,
  "finance-report": BarChart3,
  reconcile: RefreshCw,
  users: Users,
  organizer: Building2,
  fundraiser: Megaphone,
  withdrawal: Wallet,
  distribution: ShieldCheck,
  prayer: MessageSquareHeart,
  report: Flag,
  article: FileText,
  ai: Bot,
  settings: Settings,
  audit: ScrollText,
};

export interface AdminAccountViewProps {
  context: AdminAccountRoleContext;
  notifications: UserNotificationItem[];
  unreadCount: number;
  summary: UserDonationSummary;
}

export function AdminAccountView({
  context,
  notifications,
  unreadCount,
  summary,
}: AdminAccountViewProps) {
  const hasPersonalTransactions =
    summary.donationPaidCount > 0 || summary.zakatPaidCount > 0;

  return (
    <div className="space-y-5">
      <Card className="space-y-3 border-slate-800 bg-slate-900 p-4 text-white shadow-sm">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-300">
              Konsol Internal Admin
            </p>
            <h2 className="truncate text-base font-bold text-white">
              {context.subRoleLabel}
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              {context.subRoleDescription}
            </p>
          </div>
        </div>

        <Link
          href="/admin"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
        >
          <span>Buka Dashboard Admin</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <p className="text-center text-[11px] text-slate-400">
          Optimal diakses melalui layar desktop untuk moderasi &amp; audit.
        </p>
      </Card>

      {context.queues.length > 0 && (
        <section aria-labelledby="heading-antrean-admin" className="space-y-2.5">
          <h2
            id="heading-antrean-admin"
            className="text-base font-bold text-ink-900"
          >
            Antrean Tinjauan
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {context.queues.map((queue) => (
              <Link
                key={queue.key}
                href={queue.href}
                className="flex min-h-11 flex-col justify-between gap-2 rounded-xl border border-border-subtle bg-white p-3 transition-colors hover:bg-slate-50"
              >
                <span className="line-clamp-2 text-xs font-semibold text-ink-700">
                  {queue.label}
                </span>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={queue.count > 0 ? "warning" : "neutral"}>
                    {queue.count}
                  </Badge>
                  <ArrowRight
                    className="h-3.5 w-3.5 text-ink-500"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {context.quickLinks.length > 0 && (
        <section aria-labelledby="heading-modul-admin" className="space-y-2.5">
          <h2
            id="heading-modul-admin"
            className="text-base font-bold text-ink-900"
          >
            Modul Admin
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {context.quickLinks.map((item) => {
              const Icon = ADMIN_ICON_MAP[item.iconKey] ?? LayoutDashboard;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex min-h-11 items-center gap-2.5 rounded-xl border border-border-subtle bg-white px-3 py-2.5 text-xs font-semibold text-ink-900 transition-colors hover:bg-slate-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-ink-700">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <NotificationsCard items={notifications} unreadCount={unreadCount} />

      <Card className="space-y-2.5 p-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold text-ink-900">Aktivitas Pribadi</h2>
          {hasPersonalTransactions && (
            <p className="text-xs text-ink-500">
              Donasi: {formatRupiah(summary.donationPaidTotal)} · Zakat:{" "}
              {formatRupiah(summary.zakatPaidTotal)}
            </p>
          )}
        </div>
        <div className="divide-y divide-border-subtle">
          <Link
            href="/akun/riwayat"
            className="flex min-h-11 items-center justify-between text-xs font-semibold text-ink-900 hover:text-primary"
          >
            <span className="inline-flex items-center gap-2.5">
              <History className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Riwayat Transaksi Pribadi</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
          </Link>
          <Link
            href="/akun/tersimpan"
            className="flex min-h-11 items-center justify-between text-xs font-semibold text-ink-900 hover:text-primary"
          >
            <span className="inline-flex items-center gap-2.5">
              <Bookmark className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Program Tersimpan</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
          </Link>
          <Link
            href="/akun/pengingat"
            className="flex min-h-11 items-center justify-between text-xs font-semibold text-ink-900 hover:text-primary"
          >
            <span className="inline-flex items-center gap-2.5">
              <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Pengingat Ibadah</span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
          </Link>
        </div>
      </Card>
    </div>
  );
}
