import "server-only";

export interface SnapTransactionParams {
  orderId: string;
  grossAmount: number;
  itemName: string;
  customer: {
    firstName: string;
    email?: string | null;
    phone?: string | null;
  };
}

export interface SnapTransactionResult {
  token: string;
  redirectUrl: string;
  expiresAt: Date;
}

export interface MidtransStatusResponse {
  orderId: string;
  transactionStatus: string;
  fraudStatus?: string;
  statusCode: string;
  grossAmount: string;
  currency?: string;
  paymentType?: string;
  transactionId?: string;
  raw: Record<string, unknown>;
}

export interface PaymentGateway {
  readonly mode: "midtrans" | "mock";
  createSnapTransaction(
    params: SnapTransactionParams,
  ): Promise<SnapTransactionResult>;
  getTransactionStatus(orderId: string): Promise<MidtransStatusResponse>;
  verifySignature(input: {
    orderId: string;
    statusCode: string;
    grossAmount: string;
    signatureKey: string;
  }): boolean;
}

export class MidtransConfigError extends Error {
  constructor(message = "Konfigurasi Midtrans belum lengkap") {
    super(message);
    this.name = "MidtransConfigError";
  }
}

export class PaymentGatewayError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = "PaymentGatewayError";
    this.statusCode = statusCode;
  }
}
