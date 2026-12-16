"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { NotificationCategory } from "@prisma/client";
import { Bell, Check, CheckCheck, ChevronRight } from "lucide-react";
import { startNavigationProgress } from "@/components/shared/navigation-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  openNotificationAction,
} from "@/features/notifications/actions/notification-actions";
import type {
  NotificationFilterCategory,
  UserNotificationItem,
} from "@/features/notifications/services/notifications";
import { cn } from "@/lib/utils/cn";
import { formatRelativeTime } from "@/lib/utils/format";

const CATEGORY_TABS: Array<{ value: NotificationFilterCategory; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "TRANSACTION", label: "Transaksi" },
  { value: "PROGRAM_UPDATE", label: "Kabar Program" },
  { value: "SYSTEM", label: "Akun/Sistem" },
];

const CATEGORY_BADGE_LABEL: Record<NotificationCategory, string> = {
  TRANSACTION: "Transaksi",
  PROGRAM_UPDATE: "Kabar Program",
  SYSTEM: "Sistem",
  REMINDER: "Pengingat",
};

export function NotificationCenterList({
  items,
  activeCategory,
  unreadCount,
}: {
  items: UserNotificationItem[];
  activeCategory: NotificationFilterCategory;
  unreadCount: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function switchCategory(cat: NotificationFilterCategory) {
    const qs = cat === "ALL" ? "" : `?kategori=${cat}`;
    startNavigationProgress();
    router.push(`/akun/notifikasi${qs}`);
  }

  function handleOpen(item: UserNotificationItem) {
    startNavigationProgress();
    startTransition(async () => {
      const { actionUrl } = await openNotificationAction(item.id);
      if (actionUrl) {
        router.push(actionUrl);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={unreadCount > 0 ? "primary" : "neutral"}>
            {unreadCount > 0 ? `${unreadCount} belum dibaca` : "Semua terbaca"}
          </Badge>
        </div>
        {unreadCount > 0 && (
          <form action={markAllNotificationsReadAction}>
            <Button type="submit" size="sm" variant="secondary">
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tandai semua dibaca</span>
            </Button>
          </form>
        )}
      </div>

      <div
        className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter kategori notifikasi"
      >
        {CATEGORY_TABS.map((tab) => {
          const active = activeCategory === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => switchCategory(tab.value)}
              aria-pressed={active}
              className={cn(
                "min-h-10 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border-subtle bg-white text-ink-700 hover:bg-slate-50",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6 text-ink-500" aria-hidden="true" />}
          title="Belum ada notifikasi"
          description="Pemberitahuan transaksi, kabar program, dan akun akan tampil di sini."
        />
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li
              key={item.id}
              className={cn(
                "rounded-xl border p-3.5 transition-colors",
                item.readAt
                  ? "border-border-subtle bg-white"
                  : "border-emerald-200 bg-primary-soft/40",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="neutral" className="px-2 py-0 text-[10px]">
                      {CATEGORY_BADGE_LABEL[item.category]}
                    </Badge>
                    <span className="text-[11px] text-ink-500">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>

                  {item.actionUrl ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleOpen(item)}
                      className="block w-full space-y-1 text-left"
                    >
                      <p className="flex items-center gap-1 text-sm font-semibold text-ink-900 hover:text-primary">
                        <span className="min-w-0 flex-1">{item.title}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      </p>
                      <p className="text-xs leading-relaxed text-ink-700">
                        {item.body}
                      </p>
                    </button>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-ink-900">
                        {item.title}
                      </p>
                      <p className="text-xs leading-relaxed text-ink-700">
                        {item.body}
                      </p>
                    </>
                  )}
                </div>

                {!item.readAt && (
                  <form action={markNotificationReadAction}>
                    <input type="hidden" name="notificationId" value={item.id} />
                    <button
                      type="submit"
                      aria-label="Tandai notifikasi dibaca"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-emerald-100"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
