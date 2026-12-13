export type AIChatRole = "user" | "assistant";

export interface AIMessage {
  role: AIChatRole;
  content: string;
}

export interface AIGenerateParams {
  systemPrompt: string;
  messages: AIMessage[];
  maxOutputTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
}

export interface AIUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface AIGenerateResult {
  text: string;
  usage?: AIUsage;
  finishReason?: string;
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  readonly configured: boolean;
  generate(params: AIGenerateParams): Promise<AIGenerateResult>;
}
