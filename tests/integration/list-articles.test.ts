import { describe, expect, it, vi } from "vitest";
import {
  getLatestArticles,
  listArticles,
  type ListArticlesRepository,
  type PublicArticleCardItem,
} from "@/features/articles/services/list-articles";

vi.mock("@/lib/db/prisma", () => ({
  prisma: {},
}));

function makeArticle(
  id: string,
  overrides: Partial<PublicArticleCardItem> = {},
): PublicArticleCardItem {
  return {
    id,
    slug: `artikel-${id}`,
    title: `Judul ${id}`,
    excerpt: `Ringkasan ${id}`,
    coverImageUrl: "/images/placeholder-cover.svg",
    isFeatured: false,
    authorName: "Redaksi",
    publishedAt: new Date("2026-12-01T00:00:00Z"),
    category: { id: "cat-1", slug: "edukasi-zakat", name: "Edukasi Zakat" },
    ...overrides,
  };
}

describe("listArticles service integration", () => {
  it("shows featured article only on page 1 without filters and excludes it from regular list", async () => {
    const featuredItem = makeArticle("featured-1", { isFeatured: true });
    const regularItem = makeArticle("regular-1");

    const repo: ListArticlesRepository = {
      async findCategories() {
        return [{ id: "cat-1", slug: "edukasi-zakat", name: "Edukasi Zakat" }];
      },
      async findFeatured() {
        return featuredItem;
      },
      async countAndFind({ where }) {
        const excludedId =
          where.id && typeof where.id === "object" && "not" in where.id
            ? where.id.not
            : undefined;
        const pool = [featuredItem, regularItem].filter(
          (item) => item.id !== excludedId,
        );
        return { total: pool.length, items: pool };
      },
    };

    const page1 = await listArticles({}, { repo });
    expect(page1.featured?.id).toBe("featured-1");
    expect(page1.items.map((i) => i.id)).toEqual(["regular-1"]);

    const page2 = await listArticles({ halaman: "2" }, { repo });
    expect(page2.featured).toBeNull();

    const filtered = await listArticles({ kategori: "edukasi-zakat" }, { repo });
    expect(filtered.featured).toBeNull();

    const searched = await listArticles({ q: "zakat" }, { repo });
    expect(searched.featured).toBeNull();
  });

  it("excludes featured article on page 2+ so paginated items never duplicate", async () => {
    const featuredItem = makeArticle("featured-1", { isFeatured: true });
    const regulars = Array.from({ length: 11 }, (_, idx) =>
      makeArticle(`reg-${idx + 1}`),
    );
    const all = [featuredItem, ...regulars];

    const repo: ListArticlesRepository = {
      async findCategories() {
        return [{ id: "cat-1", slug: "edukasi-zakat", name: "Edukasi Zakat" }];
      },
      async findFeatured() {
        return featuredItem;
      },
      async countAndFind({ where, skip, take }) {
        const excludedId =
          where.id && typeof where.id === "object" && "not" in where.id
            ? where.id.not
            : undefined;
        const pool = all.filter((item) => item.id !== excludedId);
        return {
          total: pool.length,
          items: pool.slice(skip, skip + take),
        };
      },
    };

    const page1 = await listArticles({ halaman: "1" }, { repo });
    const page2 = await listArticles({ halaman: "2" }, { repo });

    expect(page1.featured?.id).toBe("featured-1");
    expect(page1.items).toHaveLength(10);
    expect(page2.featured).toBeNull();
    expect(page2.items.map((i) => i.id)).toEqual(["reg-11"]);
    expect(page1.total).toBe(11);
    expect(page2.total).toBe(11);
    expect(page2.totalPages).toBe(2);

    const seenIds = new Set([
      page1.featured!.id,
      ...page1.items.map((i) => i.id),
      ...page2.items.map((i) => i.id),
    ]);
    expect(seenIds.size).toBe(12);
  });

  it("getLatestArticles uses findLatest without calling countAndFind", async () => {
    const findLatest = vi.fn(async () => [makeArticle("a-1")]);
    const countAndFind = vi.fn();

    const items = await getLatestArticles(3, new Date("2026-12-14T00:00:00Z"), {
      findLatest,
      countAndFind,
    });

    expect(items).toHaveLength(1);
    expect(findLatest).toHaveBeenCalledOnce();
    expect(countAndFind).not.toHaveBeenCalled();
  });
});
