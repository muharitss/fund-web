import { handleCronReconcileRequest } from "@/features/payments/jobs/reconcile-pending";

export async function GET(request: Request) {
  return handleCronReconcileRequest(request);
}

export async function POST(request: Request) {
  return handleCronReconcileRequest(request);
}
