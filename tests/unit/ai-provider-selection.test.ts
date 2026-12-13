import { describe, expect, it, vi } from "vitest";
import {
  AIProviderError,
  DEFAULT_GEMINI_MODEL,
  GeminiAIProvider,
  getAIProvider,
  isAIProviderAvailable,
  NullAIProvider,
  registerAIProvider,
  type AIProvider,
} from "@/lib/ai";

describe("AI provider selection & Gemini resilience", () => {
  it("returns NullAIProvider when AI_PROVIDER is none, empty, unknown, or AI_API_KEY is missing", () => {
    expect(getAIProvider({})).toBeInstanceOf(NullAIProvider);
    expect(getAIProvider({ AI_PROVIDER: "none", AI_API_KEY: "secret" })).toBeInstanceOf(
      NullAIProvider,
    );
    expect(getAIProvider({ AI_PROVIDER: "gemini", AI_API_KEY: "" })).toBeInstanceOf(
      NullAIProvider,
    );
    expect(getAIProvider({ AI_PROVIDER: "unknown", AI_API_KEY: "secret" })).toBeInstanceOf(
      NullAIProvider,
    );
    expect(isAIProviderAvailable({ AI_PROVIDER: "none", AI_API_KEY: "secret" })).toBe(
      false,
    );
  });

  it("selects configured Gemini provider and allows switching via registry", () => {
    const gemini = getAIProvider({
      AI_PROVIDER: "gemini",
      AI_API_KEY: "test-key",
    });
    expect(gemini).toBeInstanceOf(GeminiAIProvider);
    expect(gemini.configured).toBe(true);
    expect(gemini.model).toBe(DEFAULT_GEMINI_MODEL);
    expect(
      isAIProviderAvailable({ AI_PROVIDER: "gemini", AI_API_KEY: "test-key" }),
    ).toBe(true);

    const customProvider: AIProvider = {
      name: "custom-test",
      model: "v1",
      configured: true,
      generate: async () => ({ text: "ok" }),
    };
    registerAIProvider("custom-test", () => customProvider);

    const selected = getAIProvider({
      AI_PROVIDER: "custom-test",
      AI_API_KEY: "k",
    });
    expect(selected).toBe(customProvider);
  });

  it("sends Gemini REST request via x-goog-api-key and parses response without logging secrets or prompt text", async () => {
    const logs: unknown[] = [];
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: { parts: [{ text: "Zakat adalah kewajiban." }] },
              finishReason: "STOP",
            },
          ],
          usageMetadata: {
            promptTokenCount: 10,
            candidatesTokenCount: 5,
            totalTokenCount: 15,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const secretKey = "AIza-SECRET-DO-NOT-LOG";
    const provider = new GeminiAIProvider({
      apiKey: secretKey,
      model: "gemini-2.5-flash",
      fetchImpl: fetchMock,
      logger: (entry) => logs.push(entry),
    });

    const result = await provider.generate({
      systemPrompt: "RAHASIA_SYSTEM_PROMPT",
      messages: [{ role: "user", content: "PESAN_PENGGUNA_RAHASIA" }],
      maxOutputTokens: 200,
      temperature: 0.2,
    });

    expect(result).toEqual({
      text: "Zakat adalah kewajiban.",
      finishReason: "STOP",
      usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("gemini-2.5-flash:generateContent");
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      secretKey,
    );

    const serializedLogs = JSON.stringify(logs);
    expect(serializedLogs).not.toContain(secretKey);
    expect(serializedLogs).not.toContain("RAHASIA_SYSTEM_PROMPT");
    expect(serializedLogs).not.toContain("PESAN_PENGGUNA_RAHASIA");
  });

  it("retries once on 5xx and succeeds if retry succeeds", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("upstream error", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Berhasil" }] } }],
          }),
          { status: 200 },
        ),
      );

    const provider = new GeminiAIProvider({
      apiKey: "key-123",
      fetchImpl: fetchMock,
      logger: () => {},
    });

    const res = await provider.generate({
      systemPrompt: "sys",
      messages: [{ role: "user", content: "hi" }],
    });
    expect(res.text).toBe("Berhasil");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries once on network error then throws PROVIDER_ERROR without leaking api key", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError("fetch failed"));

    const secret = "AIza-VERY-SECRET";
    const provider = new GeminiAIProvider({
      apiKey: secret,
      fetchImpl: fetchMock,
      logger: () => {},
    });

    let caught: unknown;
    try {
      await provider.generate({
        systemPrompt: "sys",
        messages: [{ role: "user", content: "hi" }],
      });
    } catch (error) {
      caught = error;
    }

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(caught).toBeInstanceOf(AIProviderError);
    expect((caught as AIProviderError).code).toBe("PROVIDER_ERROR");
    expect((caught as AIProviderError).message).not.toContain(secret);
  });

  it("does not retry 4xx or 429 and maps 429 to RATE_LIMITED", async () => {
    const fetch400 = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("bad request", { status: 400 }));
    const provider400 = new GeminiAIProvider({
      apiKey: "k",
      fetchImpl: fetch400,
      logger: () => {},
    });

    await expect(
      provider400.generate({
        systemPrompt: "sys",
        messages: [{ role: "user", content: "hi" }],
      }),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
    expect(fetch400).toHaveBeenCalledTimes(1);

    const fetch429 = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("quota", { status: 429 }));
    const provider429 = new GeminiAIProvider({
      apiKey: "k",
      fetchImpl: fetch429,
      logger: () => {},
    });

    await expect(
      provider429.generate({
        systemPrompt: "sys",
        messages: [{ role: "user", content: "hi" }],
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(fetch429).toHaveBeenCalledTimes(1);
  });

  it("maps timeout abort to PROVIDER_TIMEOUT without retry", async () => {
    const fetchTimeout = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
    );

    const provider = new GeminiAIProvider({
      apiKey: "k",
      timeoutMs: 15,
      fetchImpl: fetchTimeout,
      logger: () => {},
    });

    await expect(
      provider.generate({
        systemPrompt: "sys",
        messages: [{ role: "user", content: "hi" }],
      }),
    ).rejects.toMatchObject({ code: "PROVIDER_TIMEOUT" });
    expect(fetchTimeout).toHaveBeenCalledTimes(1);
  });
});
