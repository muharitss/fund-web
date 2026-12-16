"use server";

import { revalidatePath } from "next/cache";
import {
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationReadAndResolveUrl,
} from "@/features/notifications/services/notifications";
import { updateNotificationPreferences } from "@/features/notifications/services/preferences";
import { requireUser } from "@/lib/auth/guards";

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const notificationId = String(formData.get("notificationId") ?? "").trim();
  if (!notificationId) return;
  await markNotificationRead(user.id, notificationId);
  revalidatePath("/akun");
  revalidatePath("/akun/notifikasi");
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await requireUser();
  await markAllNotificationsRead(user.id);
  revalidatePath("/akun");
  revalidatePath("/akun/notifikasi");
}

export async function openNotificationAction(
  notificationId: string,
): Promise<{ actionUrl: string | null }> {
  const user = await requireUser();
  const cleanId = notificationId.trim();
  if (!cleanId) return { actionUrl: null };
  const result = await markNotificationReadAndResolveUrl(user.id, cleanId);
  revalidatePath("/akun");
  revalidatePath("/akun/notifikasi");
  return { actionUrl: result.actionUrl };
}

export async function updateNotificationPreferencesAction(input: {
  emailReceipt: boolean;
  emailProgramUpdate: boolean;
  emailReminder: boolean;
  whatsappOptIn: boolean;
}): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  const res = await updateNotificationPreferences(user.id, input);
  if (!res.ok) {
    return { ok: false, message: res.message };
  }
  revalidatePath("/akun/profil");
  return { ok: true, message: "Preferensi notifikasi berhasil disimpan." };
}
