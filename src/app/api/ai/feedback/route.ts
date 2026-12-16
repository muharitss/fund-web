import { handleAiFeedbackRequest } from "@/features/ai-assistant/services/handle-feedback-request";

export async function POST(request: Request) {
  return handleAiFeedbackRequest(request);
}
