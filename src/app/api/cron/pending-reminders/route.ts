import { handleCronPendingRemindersRequest } from "@/features/notifications/jobs/pending-reminders";

export async function GET(request: Request) {
  return handleCronPendingRemindersRequest(request);
}

export async function POST(request: Request) {
  return handleCronPendingRemindersRequest(request);
}
