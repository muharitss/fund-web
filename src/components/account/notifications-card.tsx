"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Bell, Check, ChevronRight } from "lucide-react";
import { startNavigationProgress } from "@/components/shared/navigation-progress";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  openNotificationAction,
} from "@/features/notifications/actions/notification-actions";
import type { UserNotificationItem } from "@/features/notifications/services/notifications";
import { formatRelativeTime } from "@/lib/utils/format";

export function NotificationsCard({
  items,
  unreadCount,
}: {
  items: UserNotificationItem[];
  unreadCount?: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const effectiveUnread =
    unreadCount ?? items.filter((item) => item.readAt === null).length;

  function handleOpenNotification(item: UserNotificationItem) {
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
    <Card className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink-900">Notifikasi</h2>
          {effectiveUnread > 0 && (
            <Badge variant="primary" className="px-2 py-0 text-[11px]">
              {effectiveUnread} baru
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {effectiveUnread > 0 && (
            <form action={markAllNotificationsReadAction}>
              <button
                type="submit"
                className="min-h-9 rounded-lg px-2 text-xs font-semibold text-ink-700 hover:bg-slate-100"
              >
                Tandai dibaca
              </button>
            </form>
          )}
          <Link
            href="/akun/notifikasi"
            className="inline-flex min-h-9 items-center gap-0.5 text-xs font-semibold text-primary hover:text-primary-hover"
          >
            <span>Lihat semua</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-ink-500">Belum ada notifikasi terbaru.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className={`rounded-lg border p-3 ${
                item.readAt
                  ? "border-border-subtle bg-white"
                  : "border-emerald-200 bg-primary-soft/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                {item.actionUrl ? (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleOpenNotification(item)}
                    className="min-w-0 flex-1 space-y-0.5 text-left"
                  >
                    <p className="text-xs font-semibold text-ink-900 hover:text-primary">
                      {item.title}
                    </p>
                    <p className="line-clamp-2 text-xs text-ink-700">
                      {item.body}
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </button>
                ) : (
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-semibold text-ink-900">
                      {item.title}
                    </p>
                    <p className="line-clamp-2 text-xs text-ink-700">
                      {item.body}
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                )}

                {!item.readAt && (
                  <form action={markNotificationReadAction}>
                    <input type="hidden" name="notificationId" value={item.id} />
                    <button
                      type="submit"
                      aria-label="Tandai notifikasi dibaca"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-emerald-100"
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
    </Card>
  );
}
