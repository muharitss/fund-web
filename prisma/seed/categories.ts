import { ProgramCategoryType, type PrismaClient } from "@prisma/client";

export const DEMO_PROGRAM_CATEGORIES = [
  {
    slug: "al-quran",
    name: "Al-Qur'an",
    type: ProgramCategoryType.AL_QURAN,
    sortOrder: 1,
  },
  {
    slug: "sedekah",
    name: "Sedekah",
    type: ProgramCategoryType.SEDEKAH,
    sortOrder: 2,
  },
  {
    slug: "wakaf",
    name: "Wakaf",
    type: ProgramCategoryType.WAKAF,
    sortOrder: 3,
  },
  {
    slug: "zakat",
    name: "Zakat",
    type: ProgramCategoryType.ZAKAT,
    sortOrder: 4,
  },
] as const;

export async function seedCategories(
  prisma: PrismaClient,
): Promise<Record<ProgramCategoryType, string>> {
  const result = {} as Record<ProgramCategoryType, string>;
  for (const cat of DEMO_PROGRAM_CATEGORIES) {
    const saved = await prisma.programCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, type: cat.type, sortOrder: cat.sortOrder },
      create: {
        slug: cat.slug,
        name: cat.name,
        type: cat.type,
        sortOrder: cat.sortOrder,
      },
      select: { id: true, type: true },
    });
    result[saved.type] = saved.id;
  }
  return result;
}
