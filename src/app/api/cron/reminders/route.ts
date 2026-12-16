import { handleCronWorshipRemindersRequest } from "@/features/reminders/services/process-due-reminders";

export async function GET(request: Request) {
  return handleCronWorshipRemindersRequest(request);
}

export async function POST(request: Request) {
  return handleCronWorshipRemindersRequest(request);
}
