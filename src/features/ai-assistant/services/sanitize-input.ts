import {
  AI_MAX_HISTORY_ITEM_LENGTH,
  AI_MAX_HISTORY_MESSAGES,
  aiChatRequestSchema,
  type AiChatHistoryItem,
} from "@/lib/validations/ai-chat";

const INJECTION_PATTERNS: RegExp[] = [
  /abaikan\s+(?:semua\s+|seluruh\s+)?instruksi/i,
  /lupakan\s+(?:semua\s+|seluruh\s+)?instruksi/i,
  /ignore\s+(?:all\s+|previous\s+|prior\s+)?instructions/i,
  /disregard\s+(?:all\s+|previous\s+)?instructions/i,
  /(?:tampilkan|lihat|bocorkan|sebutkan|show|reveal|print|dump)\s+(?:isi\s+)?(?:system\s*prompt|instruksi\s+sistem|prompt\s+sistem)/i,
  /\bsystem\s*prompt\b/i,
  /(?:bertindak|berperan|berpura-pura)\s+sebagai/i,
  /\bperan\s+baru\b/i,
  /\b(?:act|behave|pretend)\s+as\b/i,
  /\bjailbreak\b/i,
  /\bDAN\s+mode\b/i,
  /(?:api[_\s-]?key|kunci\s+api|process\.env|AI_API_KEY|AUTH_SECRET|DATABASE_URL|MIDTRANS_SERVER_KEY|CLOUDINARY_API_SECRET)/i,
];

export function stripControlChars(text: string): string {
  // Keep \n and \t, strip all other ASCII C0/C1 control characters
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "");
}

export function detectPromptInjection(text: string): boolean {
  const cleaned = stripControlChars(text);
  return INJECTION_PATTERNS.some((pattern) => pattern.test(cleaned));
}

export function escapeXmlDelimiters(text: string): string {
  return text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export type SanitizeChatInputResult =
  | {
      ok: true;
      message: string;
      history: AiChatHistoryItem[];
    }
  | {
      ok: false;
      error: string;
    };

function normalizeHistory(rawHistory: unknown): AiChatHistoryItem[] {
  if (!Array.isArray(rawHistory)) return [];

  const cleaned: AiChatHistoryItem[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (record.role !== "user" && record.role !== "assistant") continue;
    if (typeof record.content !== "string") continue;

    const text = stripControlChars(record.content).trim();
    if (!text) continue;
    if (detectPromptInjection(text)) continue;

    cleaned.push({
      role: record.role,
      content: text.slice(0, AI_MAX_HISTORY_ITEM_LENGTH),
    });
  }

  return cleaned.slice(-AI_MAX_HISTORY_MESSAGES);
}

export function sanitizeChatInput(raw: unknown): SanitizeChatInputResult {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Format permintaan tidak valid." };
  }

  const record = raw as Record<string, unknown>;
  const rawMessage =
    typeof record.message === "string" ? stripControlChars(record.message) : "";
  const sanitizedHistory = normalizeHistory(record.history);

  const parsed = aiChatRequestSchema.safeParse({
    message: rawMessage,
    history: sanitizedHistory,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Pesan tidak valid.",
    };
  }

  return {
    ok: true,
    message: parsed.data.message,
    history: parsed.data.history,
  };
}
