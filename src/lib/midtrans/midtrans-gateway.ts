import { verifyMidtransSignature } from "@/features/payments/services/verify-signature";
import {
  PaymentGatewayError,
  type MidtransStatusResponse,
  type PaymentGateway,
  type SnapTransactionParams,
  type SnapTransactionResult,
} from "./gateway";

const SNAP_ITEM_NAME_MAX_LENGTH = 50;
const DEFAULT_SNAP_EXPIRY_HOURS = 24;
const DEFAULT_MIDTRANS_TIMEOUT_MS = 10_000;

function truncateItemName(name: string): string {
  const cleaned = name.trim();
  if (cleaned.length <= SNAP_ITEM_NAME_MAX_LENGTH) return cleaned;
  return `${cleaned.slice(0, SNAP_ITEM_NAME_MAX_LENGTH - 3)}...`;
}

export class MidtransGateway implements PaymentGateway {
  readonly mode = "midtrans" as const;
  private readonly authHeader: string;
  private readonly snapBaseUrl: string;
  private readonly apiBaseUrl: string;
  private readonly timeoutMs: number;

  constructor(
    private readonly serverKey: string,
    isProduction: boolean,
    timeoutMs: number = DEFAULT_MIDTRANS_TIMEOUT_MS,
  ) {
    this.authHeader = `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
    this.snapBaseUrl = isProduction
      ? "https://app.midtrans.com"
      : "https://app.sandbox.midtrans.com";
    this.apiBaseUrl = isProduction
      ? "https://api.midtrans.com"
      : "https://api.sandbox.midtrans.com";
    this.timeoutMs = timeoutMs;
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit,
  ): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new PaymentGatewayError(
        "Gagal terhubung ke Midtrans atau waktu tunggu habis",
        502,
      );
    }
  }

  async createSnapTransaction(
    params: SnapTransactionParams,
  ): Promise<SnapTransactionResult> {
    const response = await this.fetchWithTimeout(
      `${this.snapBaseUrl}/snap/v1/transactions`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: this.authHeader,
        },
        body: JSON.stringify({
          transaction_details: {
            order_id: params.orderId,
            gross_amount: params.grossAmount,
          },
          item_details: [
            {
              id: "donation",
              price: params.grossAmount,
              quantity: 1,
              name: truncateItemName(params.itemName),
            },
          ],
          customer_details: {
            first_name: params.customer.firstName.slice(0, 100),
            email: params.customer.email ?? undefined,
            phone: params.customer.phone ?? undefined,
          },
        }),
      },
    );

    const body = (await response.json().catch(() => null)) as {
      token?: string;
      redirect_url?: string;
      error_messages?: string[];
    } | null;

    if (!response.ok || !body?.token) {
      throw new PaymentGatewayError(
        "Gagal membuat sesi pembayaran Midtrans",
        response.status >= 400 ? response.status : 502,
      );
    }

    return {
      token: body.token,
      redirectUrl: body.redirect_url ?? "",
      expiresAt: new Date(
        Date.now() + DEFAULT_SNAP_EXPIRY_HOURS * 60 * 60 * 1000,
      ),
    };
  }

  async getTransactionStatus(orderId: string): Promise<MidtransStatusResponse> {
    const response = await this.fetchWithTimeout(
      `${this.apiBaseUrl}/v2/${encodeURIComponent(orderId)}/status`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: this.authHeader,
        },
        cache: "no-store",
      },
    );

    const raw = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!response.ok || !raw || typeof raw.transaction_status !== "string") {
      const isNotFound =
        response.status === 404 ||
        raw?.status_code === "404" ||
        raw?.status_code === 404;
      throw new PaymentGatewayError(
        "Gagal memeriksa status transaksi di Midtrans",
        isNotFound ? 404 : 502,
      );
    }

    return {
      orderId:
        typeof raw.order_id === "string" ? raw.order_id : orderId,
      transactionStatus: raw.transaction_status,
      fraudStatus:
        typeof raw.fraud_status === "string" ? raw.fraud_status : undefined,
      statusCode:
        typeof raw.status_code === "string" ? raw.status_code : "200",
      grossAmount:
        typeof raw.gross_amount === "string" ? raw.gross_amount : "0",
      currency:
        typeof raw.currency === "string" ? raw.currency : undefined,
      paymentType:
        typeof raw.payment_type === "string" ? raw.payment_type : undefined,
      transactionId:
        typeof raw.transaction_id === "string" ? raw.transaction_id : undefined,
      raw,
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
      serverKey: this.serverKey,
    });
  }
}
