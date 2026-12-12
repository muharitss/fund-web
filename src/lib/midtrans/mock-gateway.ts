import { verifyMidtransSignature } from "@/features/payments/services/verify-signature";
import type {
  MidtransStatusResponse,
  PaymentGateway,
  SnapTransactionParams,
  SnapTransactionResult,
} from "./gateway";

const MOCK_SERVER_KEY = "mock-server-key";

/** Gateway mock khusus development ketika kredensial Midtrans belum diisi. */
export class MockPaymentGateway implements PaymentGateway {
  readonly mode = "mock" as const;

  async createSnapTransaction(
    params: SnapTransactionParams,
  ): Promise<SnapTransactionResult> {
    return {
      token: `mock-snap-${params.orderId}`,
      redirectUrl: `/donasi/status/${encodeURIComponent(params.orderId)}`,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    };
  }

  async getTransactionStatus(orderId: string): Promise<MidtransStatusResponse> {
    return {
      orderId,
      transactionStatus: "pending",
      statusCode: "201",
      grossAmount: "0.00",
      currency: "IDR",
      raw: { mock: true, order_id: orderId, transaction_status: "pending" },
    };
  }

  verifySignature(input: {
    orderId: string;
    statusCode: string;
    grossAmount: string;
    signatureKey: string;
  }): boolean {
    return verifyMidtransSignature({
      ...input,
      serverKey: MOCK_SERVER_KEY,
    });
  }
}
