import { timingSafeEqual } from "node:crypto";

/** Bandingkan dua string rahasia dalam waktu konstan untuk mencegah timing attack. */
export function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
