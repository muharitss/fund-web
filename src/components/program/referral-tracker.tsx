"use client";

import { useEffect } from "react";

export interface ReferralTrackerProps {
  referralCode?: string;
  programSlug: string;
}

const REF_CODE_PATTERN = /^[a-zA-Z0-9_-]{4,40}$/;

/** Memvalidasi kode referral di server dan menyimpannya dalam cookie httpOnly. */
export function ReferralTracker({
  referralCode,
  programSlug,
}: ReferralTrackerProps) {
  useEffect(() => {
    const trimmed = referralCode?.trim();
    if (!trimmed || !REF_CODE_PATTERN.test(trimmed) || !programSlug) return;

    void fetch("/api/referrals/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref: trimmed, programSlug }),
    }).catch(() => undefined);
  }, [referralCode, programSlug]);

  return null;
}
