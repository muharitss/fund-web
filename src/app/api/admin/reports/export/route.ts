import { handleFinanceReportExportRequest } from "@/features/ledger/services/handle-finance-report-export";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleFinanceReportExportRequest(request);
}
