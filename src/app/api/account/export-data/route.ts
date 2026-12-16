import { handleExportPersonalDataRequest } from "@/features/users/services/export-personal-data";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleExportPersonalDataRequest(request);
}
