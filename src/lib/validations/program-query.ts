import { ProgramCategoryType } from "@prisma/client";
import { z } from "zod";

export const PROGRAM_STATUS_FILTERS = ["aktif", "selesai"] as const;
export type ProgramStatusFilter = (typeof PROGRAM_STATUS_FILTERS)[number];

export const PROGRAM_SORT_OPTIONS = ["terbaru", "mendesak", "terbanyak"] as const;
export type ProgramSortOption = (typeof PROGRAM_SORT_OPTIONS)[number];

export const PROGRAM_PAGE_SIZE = 10;

const stringOrUndefined = z.preprocess(
  (value) => (Array.isArray(value) ? value[0] : value),
  z.string().trim().optional(),
);

export const programQuerySchema = z.object({
  q: stringOrUndefined
    .transform((val) => (val ? val.slice(0, 100) : undefined))
    .catch(undefined),
  kategori: z
    .preprocess(
      (value) => (Array.isArray(value) ? value[0] : value),
      z.nativeEnum(ProgramCategoryType).optional(),
    )
    .catch(undefined),
  tag: stringOrUndefined
    .transform((val) => (val ? val.toLowerCase().slice(0, 64) : undefined))
    .catch(undefined),
  mendesak: z
    .preprocess((value) => {
      const first = Array.isArray(value) ? value[0] : value;
      return first === "1" || first === "true" ? true : undefined;
    }, z.boolean().optional())
    .catch(undefined),
  status: z
    .preprocess(
      (value) => (Array.isArray(value) ? value[0] : value),
      z.enum(PROGRAM_STATUS_FILTERS),
    )
    .catch("aktif"),
  urut: z
    .preprocess(
      (value) => (Array.isArray(value) ? value[0] : value),
      z.enum(PROGRAM_SORT_OPTIONS),
    )
    .catch("terbaru"),
  halaman: z
    .preprocess(
      (value) => (Array.isArray(value) ? value[0] : value),
      z.coerce.number().int().min(1).max(1000),
    )
    .catch(1),
});

export type ProgramQuery = z.infer<typeof programQuerySchema>;

export function parseProgramQuery(
  raw: Record<string, string | string[] | undefined>,
): ProgramQuery {
  return programQuerySchema.parse(raw);
}
