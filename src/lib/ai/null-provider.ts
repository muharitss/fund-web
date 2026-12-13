import { AIProviderError } from "./errors";
import type {
  AIGenerateParams,
  AIGenerateResult,
  AIProvider,
} from "./provider";

export class NullAIProvider implements AIProvider {
  readonly name = "none";
  readonly model = "none";
  readonly configured = false;

  async generate(params: AIGenerateParams): Promise<AIGenerateResult> {
    void params;
    throw new AIProviderError(
      "NOT_CONFIGURED",
      "Asisten AI belum dikonfigurasi.",
    );
  }
}
