import { describe, expect, it } from "vitest";
import {
  isZakatCalculationQuery,
  normalizeQuery,
  tokenizeQuery,
} from "@/features/ai-assistant/services/normalize-query";

describe("normalizeQuery & tokenizeQuery", () => {
  it("lowercases, strips punctuation and control characters, and removes stopwords", () => {
    expect(normalizeQuery("  Bagaimana cara\u0007 bayar ZAKAT?!  ")).toBe(
      "bagaimana cara bayar zakat",
    );
    expect(tokenizeQuery("Bagaimana cara bayar zakat penghasilan?")).toEqual([
      "bayar",
      "zakat",
      "penghasilan",
    ]);
  });

  it("deduplicates tokens and skips single-character words", () => {
    expect(tokenizeQuery("a zakat zakat maal, dan b!")).toEqual([
      "zakat",
      "maal",
    ]);
  });

  it("detects zakat calculation and nisab queries", () => {
    expect(isZakatCalculationQuery("Berapa nisab zakat penghasilan saat ini?")).toBe(
      true,
    );
    expect(isZakatCalculationQuery("Berapa zakat fitrah per jiwa?")).toBe(true);
    expect(isZakatCalculationQuery("Bagaimana cara mendaftar fundraiser?")).toBe(
      false,
    );
  });
});
