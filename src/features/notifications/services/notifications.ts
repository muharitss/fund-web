import "server-only";
import { NotificationCategory, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface NotificationCreateInput {
  userId: string;
  type: string;
  category?: NotificationCategory;
  title: string;
  body: string;
  actionUrl?: string | null;
}

export interface NotificationWriter {
  notification: {
    create: (args: {
      data: {
        userId: string;
        type: string;
        category?: NotificationCategory;
        title: string;
        body: string;
        actionUrl?: string | null;
      };
    }) => Promise<unknown>;
  };
}

export interface UserNotificationItem {
  id: string;
  type: string;
  category: NotificationCategory;
  title: string;
  body: string;
  actionUrl: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export type NotificationFilterCategory =
  | "ALL"
  | "TRANSACTION"
  | "PROGRAM_UPDATE"
  | "SYSTEM";

/** Validasi path internal relatif agar actionUrl tidak menjadi open-redirect. */
export function sanitizeInternalActionUrl(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const trimmed = raw.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!trimmed.startsWith("/")) return null;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return null;
  if (trimmed.length > 300) return null;
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export async function createNotification(
  client: NotificationWriter,
  input: NotificationCreateInput,
): Promise<void> {
  const safeActionUrl = sanitizeInternalActionUrl(input.actionUrl);
  await client.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      category: input.category ?? NotificationCategory.SYSTEM,
      title: input.title,
      body: input.body,
      ...(safeActionUrl ? { actionUrl: safeActionUrl } : {}),
    },
  });
}

export async function listUserNotifications(
  userId: string,
  limit = 10,
): Promise<UserNotificationItem[]> {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      type: true,
      category: true,
      title: true,
      body: true,
      actionUrl: true,
      readAt: true,
      createdAt: true,
    },
  });
}

export interface NotificationCenterRepository {
  countAndFind(params: {
    where: Prisma.NotificationWhereInput;
    unreadWhere: Prisma.NotificationWhereInput;
    skip: number;
    take: number;
  }): Promise<{
    total: number;
    unreadCount: number;
    items: UserNotificationItem[];
  }>;
  markReadForUser(
    userId: string,
    notificationId: string,
  ): Promise<{ updated: boolean; actionUrl: string | null }>;
  markAllReadForUser(userId: string): Promise<number>;
}

const prismaCenterRepo: NotificationCenterRepository = {
  async countAndFind({ where, unreadWhere, skip, take }) {
    const [total, unreadCount, items] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.count({ where: unreadWhere }),
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          type: true,
          category: true,
          title: true,
          body: true,
          actionUrl: true,
          readAt: true,
          createdAt: true,
        },
      }),
    ]);
    return { total, unreadCount, items };
  },
  async markReadForUser(userId, notificationId) {
    const row = await prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true, actionUrl: true, readAt: true },
    });
    if (!row) return { updated: false, actionUrl: null };
    if (row.readAt === null) {
      await prisma.notification.updateMany({
        where: { id: notificationId, userId, readAt: null },
        data: { readAt: new Date() },
      });
    }
    return {
      updated: true,
      actionUrl: sanitizeInternalActionUrl(row.actionUrl),
    };
  },
  async markAllReadForUser(userId) {
    const res = await prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return res.count;
  },
};

export const NOTIFICATION_PAGE_SIZE = 15;

export async function listNotificationCenter(
  userId: string,
  params: {
    category?: NotificationFilterCategory;
    page?: number;
  } = {},
  repo: NotificationCenterRepository = prismaCenterRepo,
) {
  const page = Math.max(1, params.page ?? 1);
  const category = params.category ?? "ALL";

  const where: Prisma.NotificationWhereInput = { userId };
  if (category === "TRANSACTION") {
    where.category = NotificationCategory.TRANSACTION;
  } else if (category === "PROGRAM_UPDATE") {
    where.category = NotificationCategory.PROGRAM_UPDATE;
  } else if (category === "SYSTEM") {
    where.category = {
      in: [NotificationCategory.SYSTEM, NotificationCategory.REMINDER],
    };
  }

  const { total, unreadCount, items } = await repo.countAndFind({
    where,
    unreadWhere: { userId, readAt: null },
    skip: (page - 1) * NOTIFICATION_PAGE_SIZE,
    take: NOTIFICATION_PAGE_SIZE,
  });

  return {
    items: items.map((item) => ({
      ...item,
      actionUrl: sanitizeInternalActionUrl(item.actionUrl),
    })),
    total,
    unreadCount,
    page,
    totalPages: Math.max(1, Math.ceil(total / NOTIFICATION_PAGE_SIZE)),
    category,
  };
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  return prisma.notification.count({
    where: { userId, readAt: null },
  });
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
  repo: NotificationCenterRepository = prismaCenterRepo,
): Promise<boolean> {
  const res = await repo.markReadForUser(userId, notificationId);
  return res.updated;
}

export async function markNotificationReadAndResolveUrl(
  userId: string,
  notificationId: string,
  repo: NotificationCenterRepository = prismaCenterRepo,
): Promise<{ updated: boolean; actionUrl: string | null }> {
  return repo.markReadForUser(userId, notificationId);
}

export async function markAllNotificationsRead(
  userId: string,
  repo: NotificationCenterRepository = prismaCenterRepo,
): Promise<number> {
  return repo.markAllReadForUser(userId);
}
