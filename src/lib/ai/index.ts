import "server-only";
import { NullAIProvider } from "./null-provider";
import type { AIProvider } from "./provider";
import { GeminiAIProvider } from "./providers/gemini";

export { AIProviderError, type AIProviderErrorCode } from "./errors";
export { NullAIProvider } from "./null-provider";
export type {
  AIChatRole,
  AIGenerateParams,
  AIGenerateResult,
  AIMessage,
  AIProvider,
  AIUsage,
} from "./provider";
export { DEFAULT_GEMINI_MODEL, GeminiAIProvider } from "./providers/gemini";

export interface AIProviderConfig {
  apiKey: string;
  model?: string;
}

export type AIProviderFactory = (config: AIProviderConfig) => AIProvider;

const providerRegistry = new Map<string, AIProviderFactory>([
  ["gemini", ({ apiKey, model }) => new GeminiAIProvider({ apiKey, model })],
]);

export function registerAIProvider(
  name: string,
  factory: AIProviderFactory,
): void {
  providerRegistry.set(name.trim().toLowerCase(), factory);
}

export function getAIProvider(
  env: Record<string, string | undefined> = process.env,
): AIProvider {
  const providerName = env.AI_PROVIDER?.trim().toLowerCase() ?? "none";
  const apiKey = env.AI_API_KEY?.trim() ?? "";

  if (!providerName || providerName === "none" || !apiKey) {
    return new NullAIProvider();
  }

  const factory = providerRegistry.get(providerName);
  if (!factory) {
    return new NullAIProvider();
  }

  return factory({
    apiKey,
    model: env.AI_MODEL?.trim() || undefined,
  });
}

export function isAIProviderAvailable(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return getAIProvider(env).configured;
}
