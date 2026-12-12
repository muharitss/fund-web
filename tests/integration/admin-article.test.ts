import { ArticleStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createAdminArticle,
  type CreateArticleRepository,
} from "@/features/articles/services/create-article";
import {
  deleteArticleCategory,
  type ManageCategoryRepository,
} from "@/features/articles/services/manage-categories";
import { buildPublishedArticleWhere } from "@/features/articles/services/list-articles";

vi.mock("@/lib/db/prisma", () => ({
  prisma: {},
}));

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

describe("Admin article & category management", () => {
  it("sanitizes HTML content on save and generates unique slug", async () => {
    const createInTx = vi.fn().mockResolvedValue({
      id: "art-1",
      slug: "panduan-zakat-penghasilan-abc123",
    });
    const repo: CreateArticleRepository = {
      categoryExists: async () => true,
      slugExists: async (slug) => slug === "panduan-zakat-penghasilan",
      createInTx,
    };

    const nonAdmin = await createAdminArticle(USER, {}, {}, { repo });
    expect(nonAdmin).toMatchObject({ ok: false, statusCode: 403 });

    const longBody =
      "<p>Penjelasan lengkap mengenai syarat dan perhitungan zakat penghasilan bulanan sesuai ketetapan lembaga.</p><script>alert(1)</script>";

    const res = await createAdminArticle(
      ADMIN,
      {
        title: "Panduan Zakat Penghasilan",
        excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
        content: longBody,
        categoryId: "cat-1",
        coverImageUrl: "/images/placeholder-cover.svg",
        authorName: "Redaksi",
        status: ArticleStatus.PUBLISHED,
        publishedAt: "2026-12-20T09:00:00Z",
      },
      {},
      { repo },
    );

    expect(res).toMatchObject({ ok: true, id: "art-1" });
    const callArg = createInTx.mock.calls[0]?.[0];
    expect(callArg?.content).not.toContain("<script>");
    expect(callArg?.slug).toMatch(/^panduan-zakat-penghasilan-/);
  });

  it("excludes archived and future-scheduled articles in buildPublishedArticleWhere", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    const where = buildPublishedArticleWhere(now);
    expect(where).toMatchObject({
      isArchived: false,
      status: ArticleStatus.PUBLISHED,
      publishedAt: { not: null, lte: now },
    });
  });

  it("blocks deleting a category still used by articles", async () => {
    const repo: ManageCategoryRepository = {
      findByIdWithCount: async () => ({
        id: "cat-1",
        name: "Edukasi Zakat",
        articleCount: 2,
      }),
      slugExists: vi.fn(),
      createInTx: vi.fn(),
      updateInTx: vi.fn(),
      deleteInTx: vi.fn(),
    };

    const res = await deleteArticleCategory(ADMIN, "cat-1", {}, { repo });
    expect(res).toMatchObject({ ok: false, statusCode: 409 });
    expect(repo.deleteInTx).not.toHaveBeenCalled();
  });
});
