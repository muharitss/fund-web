import { z } from "zod";

export const ARTICLE_PAGE_SIZE = 10;

const slugRegex = /^[a-z0-9-]+$/;

export const articleQuerySchema = z.object({
  q: z
    .preprocess(
      (value) => (Array.isArray(value) ? value[0] : value),
      z.string().trim().optional(),
    )
    .transform((val) => (val ? val.slice(0, 100) : undefined))
    .catch(undefined),
  kategori: z
    .preprocess(
      (value) => (Array.isArray(value) ? value[0] : value),
      z
        .string()
        .trim()
        .toLowerCase()
        .regex(slugRegex)
        .optional(),
    )
    .catch(undefined),
  halaman: z
    .preprocess(
      (value) => (Array.isArray(value) ? value[0] : value),
      z.coerce.number().int().min(1).max(1000),
    )
    .catch(1),
});

export type ArticleQuery = z.infer<typeof articleQuerySchema>;

export function parseArticleQuery(
  raw: Record<string, string | string[] | undefined>,
): ArticleQuery {
  return articleQuerySchema.parse(raw);
}
