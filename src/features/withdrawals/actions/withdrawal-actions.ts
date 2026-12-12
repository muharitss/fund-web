"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { markWithdrawalPaid } from "@/features/withdrawals/services/mark-paid";
import {
  cancelWithdrawal,
  requestWithdrawal,
} from "@/features/withdrawals/services/request-withdrawal";
import {
  approveWithdrawal,
  rejectWithdrawal,
} from "@/features/withdrawals/services/review-withdrawal";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface WithdrawalActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

function revalidateWithdrawalPaths(withdrawalId?: string) {
  revalidatePath("/organizer/pencairan");
  revalidatePath("/admin/pencairan");
  revalidatePath("/admin");
  if (withdrawalId) {
    revalidatePath(`/admin/pencairan/${withdrawalId}`);
  }
}

export async function requestWithdrawalAction(
  _prev: WithdrawalActionState,
  formData: FormData,
): Promise<WithdrawalActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await requestWithdrawal(
    actor,
    {
      programId: formData.get("programId"),
      amount: formData.get("amount"),
      purpose: formData.get("purpose"),
      bankName: formData.get("bankName"),
      accountNumber: formData.get("accountNumber"),
      accountHolder: formData.get("accountHolder"),
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!res.ok) {
    return { status: "error", message: res.message };
  }
  revalidateWithdrawalPaths(res.withdrawalId);
  return { status: "success", message: "Pengajuan pencairan dana berhasil dikirim." };
}

export async function cancelWithdrawalAction(
  withdrawalId: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await cancelWithdrawal(actor, withdrawalId, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateWithdrawalPaths(withdrawalId);
  return { ok: true, message: "Pengajuan pencairan dibatalkan." };
}

export async function approveWithdrawalAction(
  withdrawalId: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await approveWithdrawal(actor, withdrawalId, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateWithdrawalPaths(withdrawalId);
  return { ok: true, message: "Pengajuan pencairan disetujui." };
}

export async function rejectWithdrawalAction(
  withdrawalId: string,
  reason: string,
): Promise<{ ok: boolean; message: string }> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const res = await rejectWithdrawal(actor, withdrawalId, reason, {
    ip: extractClientIp(hdrs),
  });
  if (!res.ok) return { ok: false, message: res.message };
  revalidateWithdrawalPaths(withdrawalId);
  return { ok: true, message: "Pengajuan pencairan ditolak." };
}

export async function markWithdrawalPaidAction(
  _prev: WithdrawalActionState,
  formData: FormData,
): Promise<WithdrawalActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const withdrawalId = String(formData.get("withdrawalId") ?? "").trim();
  const res = await markWithdrawalPaid(
    actor,
    {
      withdrawalId,
      transferReference: formData.get("transferReference"),
      paidAt: formData.get("paidAt"),
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!res.ok) {
    return { status: "error", message: res.message };
  }
  revalidateWithdrawalPaths(withdrawalId);
  return {
    status: "success",
    message: "Pencairan ditandai lunas dan dicatat ke buku besar (WITHDRAWAL_OUT).",
  };
}
