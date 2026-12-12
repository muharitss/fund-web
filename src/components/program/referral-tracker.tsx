"use client";

import { useEffect } from "react";

export interface ReferralTrackerProps {
  referralCode?: string;
}

const REF_CODE_PATTERN = /^[a-zA-Z0-9_-]{2,40}$/;

/** Menyimpan kode referral sementara di cookie untuk atribusi di phase-6. */
export function ReferralTracker({ referralCode }: ReferralTrackerProps) {
  useEffect(() => {
    const trimmed = referralCode?.trim();
    if (!trimmed || !REF_CODE_PATTERN.test(trimmed)) return;
    const maxAgeSeconds = 7 * 24 * 60 * 60;
    document.cookie = `fz_ref=${encodeURIComponent(trimmed)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax`;
  }, [referralCode]);

  return null;
}
