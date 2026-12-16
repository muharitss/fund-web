"use server";

import { revalidatePath } from "next/cache";
import {
  createWorshipReminder,
  deleteWorshipReminder,
  updateWorshipReminder,
} from "@/features/reminders/services/manage-reminders";
import { getCurrentUser } from "@/lib/auth/guards";

export interface ReminderActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

export async function createWorshipReminderAction(
  _prev: ReminderActionState,
  formData: FormData,
): Promise<ReminderActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Silakan login terlebih dahulu." };
  }

  const res = await createWorshipReminder(user.id, {
    type: formData.get("type"),
    title: formData.get("title") ?? undefined,
    programId: formData.get("programId") ?? null,
    suggestedAmount: formData.get("suggestedAmount") ?? null,
    frequency: formData.get("frequency"),
  });

  if (!res.ok) {
    return { status: "error", message: res.message };
  }

  revalidatePath("/akun/pengingat");
  return { status: "success", message: "Jadwal pengingat berhasil disimpan." };
}

export async function toggleWorshipReminderAction(
  reminderId: string,
  nextActive: boolean,
): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Autentikasi diperlukan." };

  const res = await updateWorshipReminder(user.id, reminderId, {
    isActive: nextActive,
  });
  if (!res.ok) return { ok: false, message: res.message };

  revalidatePath("/akun/pengingat");
  return {
    ok: true,
    message: nextActive ? "Pengingat diaktifkan." : "Pengingat dijeda.",
  };
}

export async function updateWorshipReminderAmountAction(
  reminderId: string,
  suggestedAmount: number | null,
): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Autentikasi diperlukan." };

  const res = await updateWorshipReminder(user.id, reminderId, {
    suggestedAmount,
  });
  if (!res.ok) return { ok: false, message: res.message };

  revalidatePath("/akun/pengingat");
  return { ok: true, message: "Nominal saran berhasil diperbarui." };
}

export async function deleteWorshipReminderAction(
  reminderId: string,
): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Autentikasi diperlukan." };

  const res = await deleteWorshipReminder(user.id, reminderId);
  if (!res.ok) return { ok: false, message: res.message };

  revalidatePath("/akun/pengingat");
  return { ok: true, message: "Pengingat berhasil dihapus." };
}
