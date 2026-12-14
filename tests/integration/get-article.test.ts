import { ArticleStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getArticleDetailBySlug,
  type ArticleDetailRecord,
  type ArticleDetailRepository,
} from "@/features/articles/services/get-article";
import type { PublicArticleCardItem } from "@/features/articles/services/list-articles";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const NOW = new Date("2026-12-14T07:00:00Z");

function makeCard(id: string): PublicArticleCardItem {
  return {
    id,
    slug: `artikel-${id}`,
    title: `Judul ${id}`,
    excerpt: `Ringkasan ${id}`,
    coverImageUrl: "/images/placeholder-cover.svg",
    isFeatured: false,
    authorName: "Redaksi",
    publishedAt: new Date("2026-12-10T00:00:00Z"),
    category: { id: "cat-1", slug: "edukasi-zakat", name: "Edukasi Zakat" },
  };
}

function makeRecord(overrides: Partial<ArticleDetailRecord> = {}): ArticleDetailRecord {
  return {
    id: "art-main",
    slug: "panduan-zakat",
    title: "Panduan Zakat",
    excerpt: "Ringkasan panduan zakat.",
    content: '<p>Baca <a href="https://example.com/?a=1&amp;b=2">tautan</a> ini.</p>',
    coverImageUrl: "/images/placeholder-cover.svg",
    sourceNote: "Fatwa MUI No. 3 Tahun 2003",
    status: ArticleStatus.PUBLISHED,
    isArchived: false,
    authorName: "Tim Redaksi",
    publishedAt: new Date("2026-12-12T00:00:00Z"),
    category: { id: "cat-1", slug: "edukasi-zakat", name: "Edukasi Zakat" },
    ...overrides,
  };
}

describe("getArticleDetailBySlug integration", () => {
  it("returns null for draft, archived, or future-scheduled articles", async () => {
    const cases = [
      makeRecord({ status: ArticleStatus.DRAFT }),
      makeRecord({ isArchived: true }),
      makeRecord({ publishedAt: new Date("2026-12-20T00:00:00Z") }),
    ];

    for (const record of cases) {
      const repo: ArticleDetailRepository = {
        findPublishedBySlug: async () => record,
        findRelatedByCategory: vi.fn(async () => []),
        findLatestExcluding: vi.fn(async () => []),
      };
      const result = await getArticleDetailBySlug("panduan-zakat", { now: NOW, repo });
      expect(result).toBeNull();
    }
  });

  it("returns sourceNote, idempotent sanitized HTML, and up to 3 non-duplicate related articles", async () => {
    const repo: ArticleDetailRepository = {
      findPublishedBySlug: async () => makeRecord(),
      findRelatedByCategory: async () => [makeCard("rel-1")],
      findLatestExcluding: async () => [makeCard("rel-1"), makeCard("rel-2"), makeCard("rel-3"), makeCard("rel-4")],
    };

    const result = await getArticleDetailBySlug("panduan-zakat", { now: NOW, repo });
    expect(result).not.toBeNull();
    expect(result?.sourceNote).toBe("Fatwa MUI No. 3 Tahun 2003");
    expect(result?.contentHtml).toContain('href="https://example.com/?a=1&amp;b=2"');
    expect(result?.contentHtml).not.toContain("&amp;amp;");
    expect(result?.related.map((r) => r.id)).toEqual(["rel-1", "rel-2", "rel-3"]);
  });
});
