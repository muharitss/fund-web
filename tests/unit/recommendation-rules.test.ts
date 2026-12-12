import { ProgramCategoryType, ProgramStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  selectRecommendedPrograms,
  type RecommendationCandidate,
} from "@/features/programs/services/get-recommendations";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const NOW = new Date("2026-12-12T12:00:00Z");

function makeProgram(
  id: string,
  overrides: Partial<RecommendationCandidate> = {},
): RecommendationCandidate {
  const categoryType =
    overrides.category?.type ?? ProgramCategoryType.SEDEKAH;
  return {
    id,
    slug: `prog-${id}`,
    title: `Program ${id}`,
    summary: "Ringkasan",
    coverImageUrl: "/images/placeholder-cover.svg",
    targetAmount: { toString: () => "10000000" },
    collectedAmount: { toString: () => "2000000" },
    donorCount: 5,
    status: ProgramStatus.ACTIVE,
    isFeatured: false,
    endDate: new Date("2027-01-20T00:00:00Z"),
    publishedAt: new Date("2026-12-01T00:00:00Z"),
    category: {
      id: `cat-${categoryType}`,
      slug: categoryType.toLowerCase(),
      name: categoryType,
      type: categoryType,
    },
    ...overrides,
  };
}

describe("program recommendation rules", () => {
  it("prioritizes category match, then urgent, then featured/newest, capped at 5 unique active programs", () => {
    const pDonated = makeProgram("p_donated", {
      category: {
        id: "cat-AL_QURAN",
        slug: "al-quran",
        name: "Al-Qur'an",
        type: ProgramCategoryType.AL_QURAN,
      },
    });
    const pCat = makeProgram("p_cat", {
      category: {
        id: "cat-AL_QURAN",
        slug: "al-quran",
        name: "Al-Qur'an",
        type: ProgramCategoryType.AL_QURAN,
      },
    });
    const pDraft = makeProgram("p_draft", { status: ProgramStatus.DRAFT });
    const pCompleted = makeProgram("p_completed", {
      status: ProgramStatus.COMPLETED,
    });
    const pExpired = makeProgram("p_expired", {
      endDate: new Date("2026-12-01T00:00:00Z"),
    });
    const pUrgent1 = makeProgram("p_urgent_1", {
      endDate: new Date("2026-12-14T00:00:00Z"),
    });
    const pUrgent2 = makeProgram("p_urgent_2", {
      endDate: new Date("2026-12-18T00:00:00Z"),
    });
    const pFeatured = makeProgram("p_featured", {
      isFeatured: true,
      endDate: null,
    });
    const pNewest = makeProgram("p_newest", {
      isFeatured: false,
      endDate: null,
      publishedAt: new Date("2026-12-11T00:00:00Z"),
    });
    const pExtra = makeProgram("p_extra", {
      isFeatured: false,
      endDate: null,
      publishedAt: new Date("2026-12-10T00:00:00Z"),
    });

    const result = selectRecommendedPrograms({
      categoryPool: [pDonated, pCat, pDraft, pExpired],
      urgentPool: [pCat, pUrgent2, pUrgent1, pExpired],
      fallbackPool: [pCompleted, pNewest, pFeatured, pExtra],
      donatedCategoryIds: ["cat-AL_QURAN"],
      donatedProgramIds: ["p_donated"],
      now: NOW,
      limit: 5,
    });

    expect(result).toHaveLength(5);
    expect(result.map((r) => r.id)).toEqual([
      "p_cat",
      "p_urgent_1",
      "p_urgent_2",
      "p_featured",
      "p_newest",
    ]);
    expect(new Set(result.map((r) => r.id)).size).toBe(5);
    expect(result[0]?.reasonLabel).toBe("Sesuai minat");
    expect(result[1]?.reasonLabel).toBe("Mendesak");
    expect(result[3]?.reasonLabel).toBe("Pilihan");
  });

  it("works for users without donation history using urgent and fallback rules", () => {
    const pUrgent = makeProgram("u1", {
      endDate: new Date("2026-12-15T00:00:00Z"),
    });
    const pLatest = makeProgram("f1", { endDate: null });

    const result = selectRecommendedPrograms({
      categoryPool: [],
      urgentPool: [pUrgent],
      fallbackPool: [pLatest],
      donatedCategoryIds: [],
      donatedProgramIds: [],
      now: NOW,
      limit: 5,
    });

    expect(result.map((r) => r.id)).toEqual(["u1", "f1"]);
  });

  it("returns empty array when no active programs are available", () => {
    const result = selectRecommendedPrograms({
      categoryPool: [],
      urgentPool: [makeProgram("ended", { endDate: new Date("2026-12-10T00:00:00Z") })],
      fallbackPool: [makeProgram("draft", { status: ProgramStatus.DRAFT })],
      donatedCategoryIds: [],
      donatedProgramIds: [],
      now: NOW,
    });

    expect(result).toEqual([]);
  });
});
