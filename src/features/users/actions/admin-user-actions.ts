"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { Role } from "@prisma/client";
import { changeUserRole } from "@/features/users/services/change-role";
import { setUserActiveStatus } from "@/features/users/services/set-active";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface AdminUserActionResult {
  ok: boolean;
  message: string;
  warning?: string;
}

export async function changeUserRoleAction(input: {
  userId: string;
  newRole: Role;
  reason: string;
  adminPassword?: string;
}): Promise<AdminUserActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await changeUserRole(actor, input, {
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidatePath("/admin/pengguna");
  revalidatePath(`/admin/pengguna/${input.userId}`);
  return {
    ok: true,
    message: "Role pengguna berhasil diperbarui.",
    warning: result.warning,
  };
}

export async function setUserActiveAction(input: {
  userId: string;
  isActive: boolean;
  reason: string;
}): Promise<AdminUserActionResult> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const result = await setUserActiveStatus(actor, input, {
    ip: extractClientIp(hdrs),
  });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  revalidatePath("/admin/pengguna");
  revalidatePath(`/admin/pengguna/${input.userId}`);
  return {
    ok: true,
    message: input.isActive
      ? "Akun pengguna berhasil diaktifkan kembali."
      : "Akun pengguna berhasil dinonaktifkan.",
  };
}
