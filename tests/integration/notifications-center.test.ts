import { NotificationCategory } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  listNotificationCenter,
  markAllNotificationsRead,
  markNotificationReadAndResolveUrl,
  sanitizeInternalActionUrl,
  type NotificationCenterRepository,
} from "@/features/notifications/services/notifications";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferenceRepository,
} from "@/features/notifications/services/preferences";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("notifications center & user preferences integration", () => {
  it("sanitizes actionUrl against open-redirect and enforces ownership on read/mark-all", async () => {
    expect(sanitizeInternalActionUrl("/akun/riwayat/123")).toBe("/akun/riwayat/123");
    expect(sanitizeInternalActionUrl("https://evil.example/phish")).toBeNull();
    expect(sanitizeInternalActionUrl("//evil.example")).toBeNull();
    expect(sanitizeInternalActionUrl("/\\evil.example")).toBeNull();

    const rows = [
      {
        id: "n1",
        userId: "user_1",
        type: "DONATION_PAID",
        category: NotificationCategory.TRANSACTION,
        title: "Donasi Berhasil",
        body: "Terima kasih atas donasi Anda.",
        actionUrl: "/akun/riwayat/d1",
        readAt: null as Date | null,
        createdAt: new Date("2026-12-16T01:00:00Z"),
      },
      {
        id: "n2",
        userId: "user_1",
        type: "LEGACY_BAD_URL",
        category: NotificationCategory.PROGRAM_UPDATE,
        title: "Kabar Program",
        body: "Update baru.",
        actionUrl: "https://evil.example",
        readAt: null as Date | null,
        createdAt: new Date("2026-12-16T02:00:00Z"),
      },
      {
        id: "n3",
        userId: "user_2",
        type: "SYSTEM",
        category: NotificationCategory.SYSTEM,
        title: "Milik User 2",
        body: "Rahasia.",
        actionUrl: "/akun",
        readAt: null as Date | null,
        createdAt: new Date("2026-12-16T03:00:00Z"),
      },
    ];

    const repo: NotificationCenterRepository = {
      async countAndFind({ where, skip, take }) {
        const filtered = rows.filter((r) => {
          if (where.userId && r.userId !== where.userId) return false;
          if (where.category && typeof where.category === "string" && r.category !== where.category) {
            return false;
          }
          return true;
        });
        const unreadCount = rows.filter(
          (r) => r.userId === where.userId && r.readAt === null,
        ).length;
        return {
          total: filtered.length,
          unreadCount,
          items: filtered.slice(skip, skip + take),
        };
      },
      async markReadForUser(userId, notificationId) {
        const hit = rows.find((r) => r.id === notificationId && r.userId === userId);
        if (!hit) return { updated: false, actionUrl: null };
        if (!hit.readAt) hit.readAt = new Date();
        return {
          updated: true,
          actionUrl: sanitizeInternalActionUrl(hit.actionUrl),
        };
      },
      async markAllReadForUser(userId) {
        let count = 0;
        for (const row of rows) {
          if (row.userId === userId && !row.readAt) {
            row.readAt = new Date();
            count += 1;
          }
        }
        return count;
      },
    };

    const center = await listNotificationCenter(
      "user_1",
      { category: "ALL", page: 1 },
      repo,
    );
    expect(center.total).toBe(2);
    expect(center.unreadCount).toBe(2);
    expect(center.items[1]?.actionUrl).toBeNull();

    // User 1 tidak bisa menandai/membaca notifikasi user 2
    const crossTenant = await markNotificationReadAndResolveUrl("user_1", "n3", repo);
    expect(crossTenant).toEqual({ updated: false, actionUrl: null });
    expect(rows[2]?.readAt).toBeNull();

    // Klik n1 menandai terbaca & mengembalikan actionUrl aman
    const openN1 = await markNotificationReadAndResolveUrl("user_1", "n1", repo);
    expect(openN1).toEqual({ updated: true, actionUrl: "/akun/riwayat/d1" });

    const markedAll = await markAllNotificationsRead("user_1", repo);
    expect(markedAll).toBe(1);
    expect(rows[2]?.readAt).toBeNull();
  });

  it("loads default preferences and saves validated user preferences", async () => {
    const store = new Map<string, typeof DEFAULT_NOTIFICATION_PREFERENCES>();
    const repo: NotificationPreferenceRepository = {
      async findByUserId(userId) {
        return store.get(userId) ?? null;
      },
      async upsertForUser(userId, data) {
        store.set(userId, data);
        return data;
      },
    };

    const initial = await getNotificationPreferences("user_1", repo);
    expect(initial).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);

    const saved = await updateNotificationPreferences(
      "user_1",
      {
        emailReceipt: true,
        emailProgramUpdate: false,
        emailReminder: false,
        whatsappOptIn: true,
      },
      repo,
    );
    expect(saved.ok).toBe(true);
    const reloaded = await getNotificationPreferences("user_1", repo);
    expect(reloaded.emailProgramUpdate).toBe(false);
    expect(reloaded.whatsappOptIn).toBe(true);
  });
});
