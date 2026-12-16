import { randomBytes } from "node:crypto";
import {
  AdminSubRole,
  PrismaClient,
  ProgramCategoryType,
  Role,
  type Prisma,
} from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

export const BASE_PROGRAM_CATEGORIES = [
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

export const BASE_ARTICLE_CATEGORIES = [
  { slug: "edukasi-zakat", name: "Edukasi Zakat", sortOrder: 1 },
  { slug: "kisah-inspiratif", name: "Kisah Inspiratif", sortOrder: 2 },
  { slug: "laporan-program", name: "Laporan Program", sortOrder: 3 },
  { slug: "info-lembaga", name: "Info Lembaga", sortOrder: 4 },
  { slug: "panduan-aplikasi", name: "Panduan Aplikasi", sortOrder: 5 },
] as const;

export const NEUTRAL_SITE_SETTINGS: Array<{
  key: string;
  value: Prisma.InputJsonValue;
}> = [
  { key: "org.name", value: "" },
  { key: "org.description", value: "" },
  { key: "org.logoUrl", value: "" },
  { key: "org.address", value: "" },
  { key: "contact.whatsapp", value: "" },
  { key: "contact.email", value: "" },
  { key: "contact.website", value: "" },
  { key: "social.instagram", value: "" },
  { key: "social.facebook", value: "" },
  { key: "social.youtube", value: "" },
  { key: "social.tiktok", value: "" },
  { key: "legal.items", value: [] },
];

export interface BootstrapDb {
  user: {
    findUnique(args: {
      where: { email: string };
      select: { id: true; role: true };
    }): Promise<{ id: string; role: Role } | null>;
    create(args: {
      data: {
        email: string;
        name: string;
        passwordHash: string;
        role: Role;
        adminSubRole?: AdminSubRole | null;
        isActive: boolean;
        emailVerified: Date;
      };
      select: { id: true };
    }): Promise<{ id: string }>;
  };
  programCategory: {
    upsert(args: {
      where: { slug: string };
      update: { name: string; type: ProgramCategoryType; sortOrder: number };
      create: {
        slug: string;
        name: string;
        type: ProgramCategoryType;
        sortOrder: number;
      };
    }): Promise<unknown>;
  };
  articleCategory: {
    upsert(args: {
      where: { slug: string };
      update: { name: string; sortOrder: number };
      create: { slug: string; name: string; sortOrder: number };
    }): Promise<unknown>;
  };
  siteSetting: {
    upsert(args: {
      where: { key: string };
      update: Record<string, never>;
      create: {
        key: string;
        value: Prisma.InputJsonValue;
        updatedById: string | null;
      };
    }): Promise<unknown>;
  };
}

export interface BootstrapOptions {
  adminEmail?: string;
  generatePassword?: () => string;
}

export interface BootstrapResult {
  adminCreated: boolean;
  adminEmail: string | null;
  generatedPassword: string | null;
  programCategoriesUpserted: number;
  articleCategoriesUpserted: number;
  siteSettingsEnsured: number;
}

function defaultGeneratePassword(): string {
  return `${randomBytes(15).toString("base64url")}!9`;
}

export async function runBootstrapProduction(
  db: BootstrapDb,
  options: BootstrapOptions = {},
): Promise<BootstrapResult> {
  const normalizedEmail = options.adminEmail?.trim().toLowerCase() || null;
  let adminId: string | null = null;
  let adminCreated = false;
  let generatedPassword: string | null = null;

  if (normalizedEmail) {
    const existing = await db.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, role: true },
    });

    if (existing) {
      adminId = existing.id;
    } else {
      const password = (options.generatePassword ?? defaultGeneratePassword)();
      const passwordHash = await hashPassword(password);
      const created = await db.user.create({
        data: {
          email: normalizedEmail,
          name: "Administrator Utama",
          passwordHash,
          role: Role.ADMIN,
          adminSubRole: AdminSubRole.SUPER_ADMIN,
          isActive: true,
          emailVerified: new Date(),
        },
        select: { id: true },
      });
      adminId = created.id;
      adminCreated = true;
      generatedPassword = password;
    }
  }

  for (const cat of BASE_PROGRAM_CATEGORIES) {
    await db.programCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, type: cat.type, sortOrder: cat.sortOrder },
      create: {
        slug: cat.slug,
        name: cat.name,
        type: cat.type,
        sortOrder: cat.sortOrder,
      },
    });
  }

  for (const cat of BASE_ARTICLE_CATEGORIES) {
    await db.articleCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: {
        slug: cat.slug,
        name: cat.name,
        sortOrder: cat.sortOrder,
      },
    });
  }

  for (const setting of NEUTRAL_SITE_SETTINGS) {
    await db.siteSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: {
        key: setting.key,
        value: setting.value,
        updatedById: adminId,
      },
    });
  }

  return {
    adminCreated,
    adminEmail: normalizedEmail,
    generatedPassword,
    programCategoriesUpserted: BASE_PROGRAM_CATEGORIES.length,
    articleCategoriesUpserted: BASE_ARTICLE_CATEGORIES.length,
    siteSettingsEnsured: NEUTRAL_SITE_SETTINGS.length,
  };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const result = await runBootstrapProduction(prisma, {
      adminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL,
    });
    console.log("Bootstrap production selesai (idempotent, tanpa data demo):");
    console.log(`- Kategori program di-upsert: ${result.programCategoriesUpserted}`);
    console.log(`- Kategori artikel di-upsert: ${result.articleCategoriesUpserted}`);
    console.log(`- Kunci SiteSetting netral dipastikan: ${result.siteSettingsEnsured}`);

    if (result.adminCreated && result.adminEmail && result.generatedPassword) {
      console.log(`- Admin pertama dibuat: ${result.adminEmail}`);
      console.log(
        `- Kata sandi sementara (TAMPIL SEKALI, wajib diganti saat login pertama): ${result.generatedPassword}`,
      );
    } else if (result.adminEmail) {
      console.log(
        `- Admin ${result.adminEmail} sudah ada (kata sandi tidak diubah).`,
      );
    } else {
      console.log(
        "- BOOTSTRAP_ADMIN_EMAIL kosong; pembuatan admin dilewati.",
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/bootstrap-production.ts");

if (isDirectExecution) {
  main().catch((error: unknown) => {
    console.error("Bootstrap production gagal:", error);
    process.exit(1);
  });
}
