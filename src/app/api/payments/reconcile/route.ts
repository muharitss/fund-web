import { handleReconcileRequest } from "@/features/payments/services/reconcile";

export async function POST(request: Request) {
  return handleReconcileRequest(request);
}
