import "server-only";
import { prisma } from "@/lib/db/prisma";

export interface NotificationCreateInput {
  userId: string;
  type: string;
  title: string;
  body: string;
}

export interface NotificationWriter {
  notification: {
    create: (args: {
      data: {
        userId: string;
        type: string;
        title: string;
        body: string;
      };
    }) => Promise<unknown>;
  };
}

export interface UserNotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: Date | null;
  createdAt: Date;
}

export async function createNotification(
  client: NotificationWriter,
  input: NotificationCreateInput,
): Promise<void> {
  await client.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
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
      title: true,
      body: true,
      readAt: true,
      createdAt: true,
    },
  });
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
): Promise<boolean> {
  const res = await prisma.notification.updateMany({
    where: { id: notificationId, userId, readAt: null },
    data: { readAt: new Date() },
  });
  return res.count > 0;
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const res = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return res.count;
}
