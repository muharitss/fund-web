"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { FundType, LedgerEntryType } from "@prisma/client";
import { createLedgerAdjustment } from "@/features/ledger/services/create-adjustment";
import { getCurrentUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface AdjustmentActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

export async function createLedgerAdjustmentAction(
  _prev: AdjustmentActionState,
  formData: FormData,
): Promise<AdjustmentActionState> {
  const [actor, hdrs] = await Promise.all([getCurrentUser(), headers()]);
  const referenceType =
    formData.get("referenceType") === "ZAKAT" ? "ZAKAT" : "DONATION";
  const referenceId = String(formData.get("referenceId") ?? "").trim();
  const entryType =
    formData.get("entryType") === LedgerEntryType.REFUND_OUT
      ? LedgerEntryType.REFUND_OUT
      : LedgerEntryType.ADJUSTMENT;
  const fundType =
    referenceType === "ZAKAT" ? FundType.ZAKAT : FundType.DONATION;
  const amount = String(formData.get("amount") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  const confirmNegativeBalance =
    formData.get("confirmNegativeBalance") === "on" ||
    formData.get("confirmNegativeBalance") === "true";

  const res = await createLedgerAdjustment(
    actor,
    {
      entryType,
      fundType,
      amount,
      referenceType,
      referenceId,
      reason,
      confirmNegativeBalance,
    },
    { ip: extractClientIp(hdrs) },
  );

  if (!res.ok) {
    return { status: "error", message: res.message };
  }

  revalidatePath(`/admin/donasi/${referenceId}`);
  revalidatePath(`/admin/zakat/${referenceId}`);
  revalidatePath("/admin/donasi");
  revalidatePath("/admin/zakat");
  revalidatePath("/admin");

  return {
    status: "success",
    message:
      entryType === LedgerEntryType.REFUND_OUT
        ? "Pencatatan refund ke ledger berhasil disimpan."
        : "Entri koreksi (adjustment) ledger berhasil disimpan.",
  };
}
