export type AIProviderErrorCode =
  | "PROVIDER_TIMEOUT"
  | "PROVIDER_ERROR"
  | "RATE_LIMITED"
  | "NOT_CONFIGURED";

export class AIProviderError extends Error {
  readonly code: AIProviderErrorCode;
  readonly statusCode?: number;

  constructor(
    code: AIProviderErrorCode,
    message: string,
    statusCode?: number,
  ) {
    super(message);
    this.name = "AIProviderError";
    this.code = code;
    this.statusCode = statusCode;
  }
}
