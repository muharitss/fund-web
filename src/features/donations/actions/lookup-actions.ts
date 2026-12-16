"use server";

import { headers } from "next/headers";
import {
  lookupGuestTransaction,
  type GuestLookupResult,
} from "@/features/donations/services/lookup-guest-transaction";
import { extractClientIp } from "@/lib/utils/rate-limit";

export type GuestLookupActionState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> }
  | {
      status: "found";
      transaction: Extract<GuestLookupResult, { ok: true }>["transaction"];
    };

export async function lookupGuestTransactionAction(
  _prevState: GuestLookupActionState,
  formData: FormData,
): Promise<GuestLookupActionState> {
  const ip = extractClientIp(await headers());
  const result = await lookupGuestTransaction(
    {
      orderId: formData.get("orderId"),
      contact: formData.get("contact"),
    },
    ip,
  );

  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      fieldErrors: result.fieldErrors,
    };
  }

  return {
    status: "found",
    transaction: result.transaction,
  };
}
