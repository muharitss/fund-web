import { NextResponse } from "next/server";
import { handleAiChatRequest } from "@/features/ai-assistant/services/handle-chat-request";

export async function POST(request: Request): Promise<NextResponse> {
  return handleAiChatRequest(request);
}
