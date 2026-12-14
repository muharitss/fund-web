import { existsSync } from "node:fs";
import path from "node:path";
import { ArticleStatus, ProgramStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { buildPublishedArticleWhere } from "@/features/articles/services/list-articles";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import {
  DEMO_ARTICLE_CATEGORIES,
  DEMO_ARTICLES,
} from "../../prisma/seed/articles";
import { daysAgo, daysFromNow, getSeedAnchorDate } from "../../prisma/seed/helpers";
import { DEMO_PROGRAM_UPDATES } from "../../prisma/seed/program-updates";
import { DEMO_PROGRAMS } from "../../prisma/seed/programs";

describe("seed articles & program updates integration", () => {
  it("memiliki >= 8 artikel di 5 kategori, draft/terjadwal tidak lolos filter publik, dan konten aman disanitasi", () => {
    expect(DEMO_ARTICLE_CATEGORIES).toHaveLength(5);
    expect(DEMO_ARTICLES.length).toBeGreaterThanOrEqual(8);

    const anchor = getSeedAnchorDate(new Date("2026-12-13T00:00:00Z"));
    const publishedWhere = buildPublishedArticleWhere(anchor);
    const lteCutoff = (publishedWhere.publishedAt as { lte: Date }).lte;

    let publicCount = 0;
    let draftCount = 0;
    let futureCount = 0;

    for (const article of DEMO_ARTICLES) {
      expect(sanitizeHtml(article.content).length).toBeGreaterThan(0);
      expect(article.content).not.toMatch(/<script/i);

      const isLocalSeedAsset = article.coverImageUrl.startsWith("/images/seed/");
      const isCloudinaryAsset = article.coverImageUrl.startsWith(
        "https://res.cloudinary.com/",
      );
      expect(isLocalSeedAsset || isCloudinaryAsset).toBe(true);
      if (isLocalSeedAsset) {
        const localFile = path.resolve(
          process.cwd(),
          "public",
          article.coverImageUrl.slice(1),
        );
        expect(existsSync(localFile)).toBe(true);
      }

      const publishedAt =
        article.publishedOffsetDays === null
          ? null
          : article.publishedOffsetDays <= 0
            ? daysAgo(anchor, Math.abs(article.publishedOffsetDays))
            : daysFromNow(anchor, article.publishedOffsetDays);

      const isPublic =
        article.status === ArticleStatus.PUBLISHED &&
        publishedAt !== null &&
        publishedAt.getTime() <= lteCutoff.getTime();

      if (article.status === ArticleStatus.DRAFT) draftCount += 1;
      if (publishedAt && publishedAt.getTime() > lteCutoff.getTime()) futureCount += 1;
      if (isPublic) publicCount += 1;
    }

    expect(publicCount).toBeGreaterThanOrEqual(5);
    expect(draftCount).toBeGreaterThanOrEqual(1);
    expect(futureCount).toBeGreaterThanOrEqual(1);
  });

  it("memiliki >= 12 update hanya untuk program publik dengan foto lokal valid", () => {
    expect(DEMO_PROGRAM_UPDATES.length).toBeGreaterThanOrEqual(12);
    const programByKey = new Map(DEMO_PROGRAMS.map((p) => [p.key, p]));

    let withPhotoCount = 0;
    for (const update of DEMO_PROGRAM_UPDATES) {
      const program = programByKey.get(update.programKey);
      expect(program).toBeDefined();
      expect(
        program?.status === ProgramStatus.ACTIVE ||
          program?.status === ProgramStatus.COMPLETED,
      ).toBe(true);
      expect(update.daysAfterStart).toBeGreaterThan(0);
      if (update.withPhoto) withPhotoCount += 1;
    }
    expect(withPhotoCount).toBeGreaterThanOrEqual(1);

    const updatePhotoPath = path.resolve(
      process.cwd(),
      "public/images/seed/update-photo.svg",
    );
    const articleCoverPath = path.resolve(
      process.cwd(),
      "public/images/seed/article-cover.svg",
    );
    expect(existsSync(updatePhotoPath)).toBe(true);
    expect(existsSync(articleCoverPath)).toBe(true);
  });
});
