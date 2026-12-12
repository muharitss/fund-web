import { DonationStatus } from "@prisma/client";

export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string | null,
): DonationStatus | null {
  const status = transactionStatus.trim().toLowerCase();
  const fraud = fraudStatus?.trim().toLowerCase() ?? "";

  if (status === "settlement") {
    return DonationStatus.PAID;
  }
  if (status === "capture") {
    if (fraud === "accept") return DonationStatus.PAID;
    if (fraud === "challenge") return DonationStatus.PENDING;
    if (fraud === "deny") return DonationStatus.FAILED;
    return null;
  }
  if (status === "pending") return DonationStatus.PENDING;
  if (status === "deny" || status === "failure") return DonationStatus.FAILED;
  if (status === "expire") return DonationStatus.EXPIRED;
  if (status === "cancel") return DonationStatus.CANCELLED;
  if (
    status === "refund" ||
    status === "partial_refund" ||
    status === "chargeback"
  ) {
    return DonationStatus.REFUNDED;
  }
  return null;
}

const VALID_TRANSITIONS: Record<DonationStatus, readonly DonationStatus[]> = {
  [DonationStatus.PENDING]: [
    DonationStatus.PAID,
    DonationStatus.FAILED,
    DonationStatus.EXPIRED,
    DonationStatus.CANCELLED,
  ],
  [DonationStatus.PAID]: [DonationStatus.REFUNDED],
  [DonationStatus.FAILED]: [],
  [DonationStatus.EXPIRED]: [],
  [DonationStatus.CANCELLED]: [],
  [DonationStatus.REFUNDED]: [],
};

export function isValidStatusTransition(
  from: DonationStatus,
  to: DonationStatus,
): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

function parseToCents(raw: string | { toString(): string }): bigint | null {
  const text = (typeof raw === "string" ? raw : raw.toString()).trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  const whole = BigInt(match[1] ?? "0");
  const fracRaw = match[2] ?? "";
  if (fracRaw.length > 2) {
    const trailing = fracRaw.slice(2);
    if (!/^0+$/.test(trailing)) return null;
  }
  const frac = BigInt(fracRaw.slice(0, 2).padEnd(2, "0"));
  return whole * 100n + frac;
}

/** Bandingkan nominal database dan payload eksternal secara eksak hingga sen. */
export function amountsMatch(
  dbAmount: string | { toString(): string },
  externalAmount: string,
): boolean {
  const left = parseToCents(dbAmount);
  const right = parseToCents(externalAmount);
  return left !== null && right !== null && left === right;
}
