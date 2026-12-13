import { computeMidtransSignature } from "@/features/payments/services/verify-signature";

export function buildSignedMidtransPayload(input: {
  orderId: string;
  grossAmount: string;
  serverKey: string;
  transactionStatus?: string;
  statusCode?: string;
  transactionId?: string;
  paymentType?: string;
  fraudStatus?: string;
  currency?: string;
}) {
  const statusCode = input.statusCode ?? "200";
  const transactionStatus = input.transactionStatus ?? "settlement";
  const signatureKey = computeMidtransSignature({
    orderId: input.orderId,
    statusCode,
    grossAmount: input.grossAmount,
    serverKey: input.serverKey,
  });

  return {
    order_id: input.orderId,
    status_code: statusCode,
    gross_amount: input.grossAmount,
    transaction_status: transactionStatus,
    fraud_status: input.fraudStatus ?? "accept",
    payment_type: input.paymentType ?? "qris",
    transaction_id: input.transactionId ?? `tx-${input.orderId}-${transactionStatus}`,
    currency: input.currency ?? "IDR",
    signature_key: signatureKey,
  };
}
