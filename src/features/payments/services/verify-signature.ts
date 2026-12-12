import { createHash, timingSafeEqual } from "node:crypto";

export interface MidtransSignatureInput {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  serverKey: string;
}

export function computeMidtransSignature({
  orderId,
  statusCode,
  grossAmount,
  serverKey,
}: MidtransSignatureInput): string {
  return createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest("hex")
    .toLowerCase();
}

export function verifyMidtransSignature(
  input: MidtransSignatureInput & { signatureKey: string },
): boolean {
  const { orderId, statusCode, grossAmount, signatureKey, serverKey } = input;
  if (!orderId || !statusCode || !grossAmount || !signatureKey || !serverKey) {
    return false;
  }

  const expected = computeMidtransSignature({
    orderId,
    statusCode,
    grossAmount,
    serverKey,
  });
  const provided = signatureKey.trim().toLowerCase();

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, providedBuf);
}
