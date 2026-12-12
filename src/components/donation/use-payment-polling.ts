"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { DonationStatus } from "@prisma/client";

const POLL_INTERVAL_MS = 5_000;
const MAX_POLL_DURATION_MS = 120_000;

export function usePaymentPolling(status: DonationStatus) {
  const router = useRouter();
  const [pollingStopped, setPollingStopped] = useState(false);

  useEffect(() => {
    if (status !== "PENDING") {
      return;
    }

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt >= MAX_POLL_DURATION_MS) {
        window.clearInterval(timer);
        setPollingStopped(true);
        return;
      }
      router.refresh();
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [status, router]);

  return {
    isPolling: status === "PENDING" && !pollingStopped,
    pollingStopped: status === "PENDING" && pollingStopped,
  };
}
