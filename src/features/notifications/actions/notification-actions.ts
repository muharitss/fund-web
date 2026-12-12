"use server";

import { revalidatePath } from "next/cache";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/features/notifications/services/notifications";
import { requireUser } from "@/lib/auth/guards";

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const notificationId = String(formData.get("notificationId") ?? "").trim();
  if (!notificationId) return;
  await markNotificationRead(user.id, notificationId);
  revalidatePath("/akun");
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await requireUser();
  await markAllNotificationsRead(user.id);
  revalidatePath("/akun");
}
