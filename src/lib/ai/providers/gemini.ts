import "server-only";
import { AIProviderError } from "../errors";
import type {
  AIGenerateParams,
  AIGenerateResult,
  AIProvider,
  AIUsage,
} from "../provider";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_MAX_RETRIES = 1;
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export interface AILogEntry {
  provider: string;
  model: string;
  durationMs: number;
  outcome: "ok" | "error";
  errorCode?: string;
  usage?: AIUsage;
}

export interface GeminiProviderOptions {
  apiKey: string;
  model?: string;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
  logger?: (entry: AILogEntry) => void;
}

function defaultLogger(entry: AILogEntry): void {
  console.info("[ai/provider]", JSON.stringify(entry));
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function parseGeminiResponse(raw: unknown): AIGenerateResult | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const candidates = Array.isArray(record.candidates) ? record.candidates : [];
  const first = candidates[0];
  if (!first || typeof first !== "object") return null;

  const firstObj = first as Record<string, unknown>;
  const content = firstObj.content;
  if (!content || typeof content !== "object") return null;

  const parts = Array.isArray((content as Record<string, unknown>).parts)
    ? ((content as Record<string, unknown>).parts as unknown[])
    : [];

  const text = parts
    .map((part) => {
      if (!part || typeof part !== "object") return "";
      const val = (part as Record<string, unknown>).text;
      return typeof val === "string" ? val : "";
    })
    .join("")
    .trim();

  if (!text) return null;

  const finishReason =
    typeof firstObj.finishReason === "string" ? firstObj.finishReason : undefined;

  let usage: AIUsage | undefined;
  const meta = record.usageMetadata;
  if (meta && typeof meta === "object") {
    const m = meta as Record<string, unknown>;
    usage = {
      promptTokens:
        typeof m.promptTokenCount === "number" ? m.promptTokenCount : undefined,
      completionTokens:
        typeof m.candidatesTokenCount === "number"
          ? m.candidatesTokenCount
          : undefined,
      totalTokens:
        typeof m.totalTokenCount === "number" ? m.totalTokenCount : undefined,
    };
  }

  return { text, usage, finishReason };
}

export class GeminiAIProvider implements AIProvider {
  readonly name = "gemini";
  readonly model: string;
  readonly configured = true;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;
  private readonly logger: (entry: AILogEntry) => void;

  constructor(options: GeminiProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.model = options.model?.trim() || DEFAULT_GEMINI_MODEL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.logger = options.logger ?? defaultLogger;
  }

  async generate(params: AIGenerateParams): Promise<AIGenerateResult> {
    if (!this.apiKey) {
      throw new AIProviderError(
        "NOT_CONFIGURED",
        "Asisten AI belum dikonfigurasi.",
      );
    }

    const startedAt = Date.now();
    const url = `${GEMINI_API_BASE}/${encodeURIComponent(this.model)}:generateContent`;
    const body = JSON.stringify({
      system_instruction: {
        parts: [{ text: params.systemPrompt }],
      },
      contents: params.messages.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      })),
      generationConfig: {
        ...(typeof params.maxOutputTokens === "number"
          ? { maxOutputTokens: params.maxOutputTokens }
          : {}),
        ...(typeof params.temperature === "number"
          ? { temperature: params.temperature }
          : {}),
      },
    });

    let lastError: AIProviderError | null = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);

      const onExternalAbort = () => controller.abort();
      params.signal?.addEventListener("abort", onExternalAbort, { once: true });

      try {
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body,
          signal: controller.signal,
        });

        if (response.status === 429) {
          throw new AIProviderError(
            "RATE_LIMITED",
            "Layanan AI sedang sibuk.",
            429,
          );
        }

        if (response.status >= 500) {
          lastError = new AIProviderError(
            "PROVIDER_ERROR",
            "Gagal menghubungi layanan AI.",
            response.status,
          );
          if (attempt < this.maxRetries) continue;
          throw lastError;
        }

        if (!response.ok) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "Permintaan ke layanan AI ditolak.",
            response.status,
          );
        }

        const parsed = parseGeminiResponse(await response.json().catch(() => null));
        if (!parsed) {
          throw new AIProviderError(
            "PROVIDER_ERROR",
            "Respons layanan AI tidak valid.",
            502,
          );
        }

        this.logger({
          provider: this.name,
          model: this.model,
          durationMs: Date.now() - startedAt,
          outcome: "ok",
          usage: parsed.usage,
        });

        return parsed;
      } catch (error) {
        if (error instanceof AIProviderError) {
          lastError = error;
          if (error.statusCode && error.statusCode >= 500 && attempt < this.maxRetries) {
            continue;
          }
          break;
        }

        if (timedOut || isAbortError(error)) {
          lastError = new AIProviderError(
            "PROVIDER_TIMEOUT",
            "Waktu tunggu layanan AI habis.",
          );
          break;
        }

        lastError = new AIProviderError(
          "PROVIDER_ERROR",
          "Gagal menghubungi layanan AI.",
        );
        if (attempt < this.maxRetries) continue;
        break;
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", onExternalAbort);
      }
    }

    const finalError =
      lastError ??
      new AIProviderError("PROVIDER_ERROR", "Gagal menghubungi layanan AI.");

    this.logger({
      provider: this.name,
      model: this.model,
      durationMs: Date.now() - startedAt,
      outcome: "error",
      errorCode: finalError.code,
    });

    throw finalError;
  }
}
