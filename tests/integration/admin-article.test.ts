import { ArticleStatus, Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => {
  const article = {
    findUnique: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
    findMany: vi.fn(),
  };
  const auditLog = {
    create: vi.fn(),
  };
  return {
    mockPrisma: {
      article,
      auditLog,
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({ article, auditLog }),
      ),
    },
  };
});

vi.mock("@/lib/db/prisma", () => ({
  prisma: mockPrisma,
}));

import {
  createAdminArticle,
  type CreateArticleRepository,
} from "@/features/articles/services/create-article";
import { listAdminArticles } from "@/features/articles/services/list-admin-articles";
import { buildPublishedArticleWhere } from "@/features/articles/services/list-articles";
import {
  deleteArticleCategory,
  type ManageCategoryRepository,
} from "@/features/articles/services/manage-categories";
import {
  publishArticle,
  unpublishArticle,
} from "@/features/articles/services/publish-article";
import {
  updateAdminArticle,
  type UpdateArticleRepository,
} from "@/features/articles/services/update-article";
import { articleInputSchema } from "@/lib/validations/article";

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

const LONG_BODY =
  "<p>Penjelasan lengkap mengenai syarat dan perhitungan zakat penghasilan bulanan sesuai ketetapan lembaga.</p>";

describe("Admin article & category management", () => {
  beforeEach(() => {
    mockPrisma.article.findUnique.mockReset();
    mockPrisma.article.update.mockReset();
    mockPrisma.article.count.mockReset();
    mockPrisma.article.findMany.mockReset();
    mockPrisma.auditLog.create.mockReset();
  });

  it("parses datetime-local in Asia/Jakarta, rejects invalid dates/covers/empty stripped body", () => {
    const valid = articleInputSchema.safeParse({
      title: "Panduan Zakat Penghasilan",
      excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
      content: LONG_BODY,
      categoryId: "cat-1",
      coverImageUrl: "https://res.cloudinary.com/demo/image/upload/v1/cover.jpg",
      authorName: "Redaksi",
      status: ArticleStatus.PUBLISHED,
      publishedAt: "2026-12-14T14:00",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.publishedAt?.toISOString()).toBe("2026-12-14T07:00:00.000Z");
    }

    const badDate = articleInputSchema.safeParse({
      title: "Panduan Zakat Penghasilan",
      excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
      content: LONG_BODY,
      categoryId: "cat-1",
      coverImageUrl: "/images/placeholder-cover.svg",
      authorName: "Redaksi",
      publishedAt: "bukan-tanggal",
    });
    expect(badDate.success).toBe(false);

    for (const badCover of ["//evil.test/x.png", "https://evil.test/x.png"]) {
      expect(
        articleInputSchema.safeParse({
          title: "Panduan Zakat Penghasilan",
          excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
          content: LONG_BODY,
          categoryId: "cat-1",
          coverImageUrl: badCover,
          authorName: "Redaksi",
        }).success,
      ).toBe(false);
    }

    const styleOnly = articleInputSchema.safeParse({
      title: "Panduan Zakat Penghasilan",
      excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
      content: `<style>${"a".repeat(120)}</style><p>Pendek</p>`,
      categoryId: "cat-1",
      coverImageUrl: "/images/placeholder-cover.svg",
      authorName: "Redaksi",
    });
    expect(styleOnly.success).toBe(false);
  });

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

    const longBody = `${LONG_BODY}<script>alert(1)</script>`;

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

  it("blocks featuring draft or future-scheduled articles and maps P2002 on create", async () => {
    const createInTx = vi.fn().mockRejectedValue({ code: "P2002" });
    const repo: CreateArticleRepository = {
      categoryExists: async () => true,
      slugExists: async () => false,
      createInTx,
    };
    const now = () => new Date("2026-12-14T07:00:00Z");

    const draftFeatured = await createAdminArticle(
      ADMIN,
      {
        title: "Panduan Zakat Penghasilan",
        excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
        content: LONG_BODY,
        categoryId: "cat-1",
        coverImageUrl: "/images/placeholder-cover.svg",
        authorName: "Redaksi",
        status: ArticleStatus.DRAFT,
        isFeatured: true,
      },
      {},
      { repo, now },
    );
    expect(draftFeatured).toMatchObject({ ok: false, statusCode: 400 });

    const futureFeatured = await createAdminArticle(
      ADMIN,
      {
        title: "Panduan Zakat Penghasilan",
        excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
        content: LONG_BODY,
        categoryId: "cat-1",
        coverImageUrl: "/images/placeholder-cover.svg",
        authorName: "Redaksi",
        status: ArticleStatus.PUBLISHED,
        publishedAt: "2026-12-20T09:00:00Z",
        isFeatured: true,
      },
      {},
      { repo, now },
    );
    expect(futureFeatured).toMatchObject({ ok: false, statusCode: 400 });

    const raceConflict = await createAdminArticle(
      ADMIN,
      {
        title: "Panduan Zakat Penghasilan",
        excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
        content: LONG_BODY,
        categoryId: "cat-1",
        coverImageUrl: "/images/placeholder-cover.svg",
        authorName: "Redaksi",
        status: ArticleStatus.PUBLISHED,
      },
      {},
      { repo, now },
    );
    expect(raceConflict).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("guards archived articles, emits slug warning, and cleans up replaced cover on update", async () => {
    const now = () => new Date("2026-12-14T07:00:00Z");
    const updateInTx = vi.fn().mockResolvedValue(undefined);
    const deleteCover = vi.fn().mockRejectedValue(new Error("cloudinary down"));

    const archivedRepo: UpdateArticleRepository = {
      findById: async () => ({
        id: "art-1",
        slug: "lama",
        status: ArticleStatus.DRAFT,
        isFeatured: false,
        isArchived: true,
        coverImagePublicId: "articles/old",
        publishedAt: null,
      }),
      categoryExists: async () => true,
      slugExistsOther: async () => false,
      updateInTx,
    };

    const blocked = await updateAdminArticle(
      ADMIN,
      "art-1",
      {
        title: "Panduan Zakat Penghasilan",
        excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
        content: LONG_BODY,
        categoryId: "cat-1",
        coverImageUrl: "/images/placeholder-cover.svg",
        authorName: "Redaksi",
        status: ArticleStatus.PUBLISHED,
      },
      {},
      { repo: archivedRepo, now, deleteCover },
    );
    expect(blocked).toMatchObject({ ok: false, statusCode: 409 });

    const liveRepo: UpdateArticleRepository = {
      ...archivedRepo,
      findById: async () => ({
        id: "art-1",
        slug: "slug-lama",
        status: ArticleStatus.PUBLISHED,
        isFeatured: false,
        isArchived: false,
        coverImagePublicId: "articles/old",
        publishedAt: new Date("2026-12-10T00:00:00Z"),
      }),
    };

    const updated = await updateAdminArticle(
      ADMIN,
      "art-1",
      {
        title: "Panduan Zakat Penghasilan",
        slug: "slug-baru",
        excerpt: "Cara menghitung zakat penghasilan dengan mudah.",
        content: LONG_BODY,
        categoryId: "cat-1",
        coverImageUrl: "https://res.cloudinary.com/demo/image/upload/v1/new.jpg",
        coverImagePublicId: "articles/new",
        authorName: "Redaksi",
        status: ArticleStatus.PUBLISHED,
        publishedAt: "2026-12-14T14:00",
        isFeatured: true,
      },
      {},
      { repo: liveRepo, now, deleteCover },
    );
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.warning).toContain("Slug diubah");
    }
    expect(deleteCover).toHaveBeenCalledWith("articles/old");
  });

  it("publishArticle blocks archived items and unpublishArticle resets featured and publishedAt", async () => {
    mockPrisma.article.findUnique.mockResolvedValueOnce({
      id: "art-1",
      status: ArticleStatus.DRAFT,
      isArchived: true,
      publishedAt: null,
    });
    const pubBlocked = await publishArticle(ADMIN, "art-1");
    expect(pubBlocked).toMatchObject({ ok: false, statusCode: 409 });

    mockPrisma.article.findUnique.mockResolvedValueOnce({
      id: "art-1",
      status: ArticleStatus.PUBLISHED,
      isFeatured: true,
      publishedAt: new Date("2026-12-01T00:00:00Z"),
    });
    mockPrisma.article.update.mockResolvedValueOnce({});
    mockPrisma.auditLog.create.mockResolvedValueOnce({});

    const unpub = await unpublishArticle(ADMIN, "art-1");
    expect(unpub).toEqual({ ok: true });
    expect(mockPrisma.article.update).toHaveBeenCalledWith({
      where: { id: "art-1" },
      data: {
        status: ArticleStatus.DRAFT,
        isFeatured: false,
        publishedAt: null,
      },
    });
  });

  it("clamps non-integer or infinite page params in listAdminArticles", async () => {
    mockPrisma.article.count.mockResolvedValue(0);
    mockPrisma.article.findMany.mockResolvedValue([]);

    await listAdminArticles({ page: Number.POSITIVE_INFINITY, pageSize: 20 });
    expect(mockPrisma.article.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 0, take: 20 }),
    );

    await listAdminArticles({ page: 2.9, pageSize: 10 });
    expect(mockPrisma.article.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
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

  it("blocks deleting a category still used by articles and maps P2003 race", async () => {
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

    const raceRepo: ManageCategoryRepository = {
      ...repo,
      findByIdWithCount: async () => ({
        id: "cat-1",
        name: "Edukasi Zakat",
        articleCount: 0,
      }),
      deleteInTx: vi.fn().mockRejectedValue({ code: "P2003" }),
    };

    const raceRes = await deleteArticleCategory(ADMIN, "cat-1", {}, { repo: raceRepo });
    expect(raceRes).toMatchObject({ ok: false, statusCode: 409 });
  });
});
