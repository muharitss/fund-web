import { Bell, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/features/notifications/actions/notification-actions";
import type { UserNotificationItem } from "@/features/notifications/services/notifications";
import { formatRelativeTime } from "@/lib/utils/format";

export function NotificationsCard({
  items,
}: {
  items: UserNotificationItem[];
}) {
  if (items.length === 0) return null;
  const unreadCount = items.filter((item) => item.readAt === null).length;

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink-900">
            Notifikasi {unreadCount > 0 ? `(${unreadCount} baru)` : ""}
          </h2>
        </div>
        {unreadCount > 0 && (
          <form action={markAllNotificationsReadAction}>
            <button
              type="submit"
              className="min-h-9 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary-soft"
            >
              Tandai semua dibaca
            </button>
          </form>
        )}
      </div>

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
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-ink-900">{item.title}</p>
                <p className="text-xs text-ink-700">{item.body}</p>
                <p className="text-[11px] text-ink-500">
                  {formatRelativeTime(item.createdAt)}
                </p>
              </div>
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
    </Card>
  );
}
