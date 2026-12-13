import { handleHealthReady } from "@/lib/monitoring/health";

export async function GET(request: Request) {
  return handleHealthReady(request);
}
