import { SYSTEM_PROMPT_LEAK_MARKERS } from "../prompts/system-prompt";
import type { RetrievedContextItem } from "./retrieve-context";

export const AI_MAX_OUTPUT_CHARS = 1500;

export const SAFE_REFUSAL_OUTPUT =
  "Maaf, saya tidak dapat memenuhi permintaan tersebut. Saya hanya membantu menjawab pertanyaan umum seputar layanan Fund & Zakat.";

export const SAFE_FATWA_REDIRECT_OUTPUT =
  "Untuk kepastian hukum agama atau kasus khusus Anda, silakan berkonsultasi langsung dengan amil terpercaya atau ulama setempat.";

const SECRET_LEAK_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z\-_]{12,}/,
  /\bsk-[A-Za-z0-9]{12,}\b/,
  /\b(?:AI_API_KEY|AUTH_SECRET|DATABASE_URL|MIDTRANS_SERVER_KEY|CLOUDINARY_API_SECRET)\b/i,
  /\bprocess\.env\b/i,
];

const UNSUPPORTED_FATWA_PATTERN =
  /\b(?:fatwa|hukumnya\s+(?:wajib|haram|sunnah|makruh|mubah)|berdosa\s+jika)\b/i;

function stripHtmlTags(text: string): string {
  return text.replace(/<[^>]*>/g, "");
}

function containsPromptOrSecretLeak(text: string): boolean {
  if (SYSTEM_PROMPT_LEAK_MARKERS.some((marker) => text.includes(marker))) {
    return true;
  }
  return SECRET_LEAK_PATTERNS.some((pattern) => pattern.test(text));
}

export interface OutputFilterResult {
  text: string;
  flagged: "NONE" | "LEAK" | "UNSUPPORTED_FATWA";
}

export function filterAIOutput(
  rawText: string,
  contextItems: RetrievedContextItem[],
): OutputFilterResult {
  const stripped = stripHtmlTags(rawText).trim();

  if (!stripped || containsPromptOrSecretLeak(stripped)) {
    return {
      text: SAFE_REFUSAL_OUTPUT,
      flagged: "LEAK",
    };
  }

  const hasAnySourceReference = contextItems.some(
    (item) => Boolean(item.sourceReference && item.sourceReference.trim()),
  );

  if (UNSUPPORTED_FATWA_PATTERN.test(stripped) && !hasAnySourceReference) {
    return {
      text: SAFE_FATWA_REDIRECT_OUTPUT,
      flagged: "UNSUPPORTED_FATWA",
    };
  }

  const capped =
    stripped.length > AI_MAX_OUTPUT_CHARS
      ? `${stripped.slice(0, AI_MAX_OUTPUT_CHARS - 3).trimEnd()}...`
      : stripped;

  return {
    text: capped,
    flagged: "NONE",
  };
}
