import { describe, expect, it } from "vitest";
import { generateUniqueSlug, slugifyTitle } from "@/lib/utils/slug";

describe("program slug utilities", () => {
  it("normalizes Indonesian titles into URL-safe slugs", () => {
    expect(slugifyTitle("Wakaf Sumur Bor: Desa Terpencil 2026!")).toBe(
      "wakaf-sumur-bor-desa-terpencil-2026",
    );
    expect(slugifyTitle("   ")).toBe("program");
  });

  it("appends a random suffix when slug already exists", async () => {
    const existing = new Set(["bantuan-pangan-dhuafa"]);
    const unique = await generateUniqueSlug(
      "Bantuan Pangan Dhuafa",
      async (slug) => existing.has(slug),
      () => "abc123",
    );

    expect(unique).toBe("bantuan-pangan-dhuafa-abc123");
  });
});
