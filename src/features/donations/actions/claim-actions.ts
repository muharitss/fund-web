"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  claimGuestTransactions,
  sendGuestClaimVerificationEmail,
} from "@/features/donations/services/claim-guest-transactions";
import { requireUser } from "@/lib/auth/guards";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface ClaimActionState {
  status: "idle" | "sent" | "claimed" | "error";
  message?: string;
}

export async function sendGuestClaimEmailAction(): Promise<ClaimActionState> {
  const user = await requireUser();
  const ip = extractClientIp(await headers());
  const result = await sendGuestClaimVerificationEmail(user.id, ip);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }
  return { status: "sent", message: result.message };
}

export async function claimGuestHistoryAction(
  _prevState: ClaimActionState,
  formData: FormData,
): Promise<ClaimActionState> {
  const user = await requireUser();
  const ip = extractClientIp(await headers());
  const rawToken = formData.get("claimToken");
  const claimToken = typeof rawToken === "string" ? rawToken.trim() : undefined;

  const result = await claimGuestTransactions({
    userId: user.id,
    claimToken: claimToken || undefined,
    ip,
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/akun");
  revalidatePath("/akun/riwayat");
  return { status: "claimed", message: result.message };
}
