import { MidtransConfigError, type PaymentGateway } from "./gateway";
import { MidtransGateway } from "./midtrans-gateway";
import { MockPaymentGateway } from "./mock-gateway";

export type {
  MidtransStatusResponse,
  PaymentGateway,
  SnapTransactionParams,
  SnapTransactionResult,
} from "./gateway";
export { MidtransConfigError, PaymentGatewayError } from "./gateway";
export { MidtransGateway } from "./midtrans-gateway";
export { MockPaymentGateway } from "./mock-gateway";

export function getPaymentGateway(
  env: Record<string, string | undefined> = process.env,
): PaymentGateway {
  const serverKey = env.MIDTRANS_SERVER_KEY?.trim();
  const isProduction = env.NODE_ENV === "production";

  if (!serverKey) {
    if (isProduction) {
      throw new MidtransConfigError(
        "MIDTRANS_SERVER_KEY wajib diisi di environment production",
      );
    }
    return new MockPaymentGateway();
  }

  const midtransProd =
    env.MIDTRANS_IS_PRODUCTION?.trim().toLowerCase() === "true" ||
    env.MIDTRANS_IS_PRODUCTION?.trim() === "1";

  return new MidtransGateway(serverKey, midtransProd);
}
