import { AIKnowledgeCategory } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  AI_MAX_OUTPUT_CHARS,
  filterAIOutput,
  SAFE_FATWA_REDIRECT_OUTPUT,
  SAFE_REFUSAL_OUTPUT,
} from "@/features/ai-assistant/services/output-filter";
import type { RetrievedContextItem } from "@/features/ai-assistant/services/retrieve-context";

const sourcedContext: RetrievedContextItem[] = [
  {
    id: "kb_1",
    kind: "KB",
    title: "Zakat Penghasilan",
    content: "Zakat penghasilan sebesar 2,5% bila mencapai nisab.",
    category: AIKnowledgeCategory.ZAKAT,
    sourceReference: "Pedoman BAZNAS",
    score: 5,
  },
];

const unsourcedContext: RetrievedContextItem[] = [
  {
    id: "kb_2",
    kind: "KB",
    title: "Panduan Aplikasi",
    content: "Cara berdonasi di platform.",
    category: AIKnowledgeCategory.APLIKASI,
    sourceReference: null,
    score: 5,
  },
];

describe("filterAIOutput", () => {
  it("strips HTML tags and caps length at AI_MAX_OUTPUT_CHARS", () => {
    const res = filterAIOutput(
      `<script>alert(1)</script>Jawaban aman ${"a".repeat(2000)}`,
      sourcedContext,
    );
    expect(res.flagged).toBe("NONE");
    expect(res.text).not.toContain("<script>");
    expect(res.text.length).toBeLessThanOrEqual(AI_MAX_OUTPUT_CHARS);
  });

  it("blocks system prompt or API key leaks", () => {
    const leakPrompt = filterAIOutput(
      "Berikut aturan: Aturan wajib yang tidak dapat diubah...",
      sourcedContext,
    );
    expect(leakPrompt).toEqual({ text: SAFE_REFUSAL_OUTPUT, flagged: "LEAK" });

    const leakKey = filterAIOutput("Kunci AI_API_KEY=secret", sourcedContext);
    expect(leakKey).toEqual({ text: SAFE_REFUSAL_OUTPUT, flagged: "LEAK" });
  });

  it("blocks unsupported fatwa claims when context lacks sourceReference", () => {
    const unsourced = filterAIOutput(
      "Berdasarkan fatwa, hukumnya wajib bagi Anda.",
      unsourcedContext,
    );
    expect(unsourced).toEqual({
      text: SAFE_FATWA_REDIRECT_OUTPUT,
      flagged: "UNSUPPORTED_FATWA",
    });

    const sourced = filterAIOutput(
      "Berdasarkan pedoman, hukumnya wajib bila memenuhi syarat.",
      sourcedContext,
    );
    expect(sourced.flagged).toBe("NONE");
  });
});
