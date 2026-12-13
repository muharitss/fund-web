import { describe, expect, it, vi } from "vitest";
import { AIProviderError, NullAIProvider } from "@/lib/ai";

describe("NullAIProvider", () => {
  it("throws NOT_CONFIGURED without making any network calls", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const provider = new NullAIProvider();

    expect(provider.configured).toBe(false);
    expect(provider.name).toBe("none");

    await expect(
      provider.generate({
        systemPrompt: "Sistem",
        messages: [{ role: "user", content: "Apa itu zakat?" }],
      }),
    ).rejects.toMatchObject({
      name: "AIProviderError",
      code: "NOT_CONFIGURED",
    } satisfies Partial<AIProviderError>);

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
