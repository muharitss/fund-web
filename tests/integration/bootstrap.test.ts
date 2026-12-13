import { Role } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  BASE_ARTICLE_CATEGORIES,
  BASE_PROGRAM_CATEGORIES,
  NEUTRAL_SITE_SETTINGS,
  runBootstrapProduction,
  type BootstrapDb,
} from "../../scripts/bootstrap-production";
import { assertSafeDbReset } from "../../scripts/safe-db-reset";

function createInMemoryBootstrapDb(): {
  db: BootstrapDb;
  state: {
    users: Map<string, { id: string; email: string; role: Role; passwordHash: string }>;
    programCategories: Map<string, unknown>;
    articleCategories: Map<string, unknown>;
    siteSettings: Map<string, { value: unknown; updatedById: string | null }>;
  };
} {
  const users = new Map<
    string,
    { id: string; email: string; role: Role; passwordHash: string }
  >();
  const programCategories = new Map<string, unknown>();
  const articleCategories = new Map<string, unknown>();
  const siteSettings = new Map<
    string,
    { value: unknown; updatedById: string | null }
  >();

  const db: BootstrapDb = {
    user: {
      findUnique: async ({ where }) => {
        const found = users.get(where.email);
        return found ? { id: found.id, role: found.role } : null;
      },
      create: async ({ data }) => {
        const id = `usr_${users.size + 1}`;
        users.set(data.email, {
          id,
          email: data.email,
          role: data.role,
          passwordHash: data.passwordHash,
        });
        return { id };
      },
    },
    programCategory: {
      upsert: async ({ where, create }) => {
        programCategories.set(where.slug, create);
      },
    },
    articleCategory: {
      upsert: async ({ where, create }) => {
        articleCategories.set(where.slug, create);
      },
    },
    siteSetting: {
      upsert: async ({ where, create }) => {
        if (!siteSettings.has(where.key)) {
          siteSettings.set(where.key, {
            value: create.value,
            updatedById: create.updatedById,
          });
        }
      },
    },
  };

  return {
    db,
    state: { users, programCategories, articleCategories, siteSettings },
  };
}

describe("production bootstrap & safe db:reset guard", () => {
  it("runs idempotently without demo data and preserves existing admin/settings", async () => {
    const { db, state } = createInMemoryBootstrapDb();

    const first = await runBootstrapProduction(db, {
      adminEmail: "Admin@Lembaga.org",
      generatePassword: () => "GeneratedOneTimePass99!",
    });
    expect(first.adminCreated).toBe(true);
    expect(first.adminEmail).toBe("admin@lembaga.org");
    expect(first.generatedPassword).toBe("GeneratedOneTimePass99!");
    expect(first.programCategoriesUpserted).toBe(BASE_PROGRAM_CATEGORIES.length);
    expect(first.articleCategoriesUpserted).toBe(BASE_ARTICLE_CATEGORIES.length);
    expect(first.siteSettingsEnsured).toBe(NEUTRAL_SITE_SETTINGS.length);

    // Simulasikan admin mengubah pengaturan lembaga setelah bootstrap pertama
    state.siteSettings.set("org.name", {
      value: "LAZ Amanah Nusantara",
      updatedById: "usr_1",
    });

    const firstHash = state.users.get("admin@lembaga.org")?.passwordHash;

    const second = await runBootstrapProduction(db, {
      adminEmail: "admin@lembaga.org",
      generatePassword: () => "ShouldNotOverwrite!",
    });
    expect(second.adminCreated).toBe(false);
    expect(second.generatedPassword).toBeNull();
    expect(state.users.size).toBe(1);
    expect(state.users.get("admin@lembaga.org")?.passwordHash).toBe(firstHash);
    expect(state.siteSettings.get("org.name")?.value).toBe("LAZ Amanah Nusantara");
    expect(state.siteSettings.get("legal.items")?.value).toEqual([]);
  });

  it("blocks db:reset in production or against non-local database URLs", () => {
    expect(() =>
      assertSafeDbReset({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/fund_zakat",
      }),
    ).toThrow(/DITOLAK/);

    expect(() =>
      assertSafeDbReset({
        NODE_ENV: "development",
        DATABASE_URL:
          "postgresql://user:pass@ep-calm-bread.us-east-2.aws.neon.tech/neondb?sslmode=require",
      }),
    ).toThrow(/hanya diizinkan untuk database lokal/i);

    expect(() =>
      assertSafeDbReset({
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/fund_zakat",
      }),
    ).not.toThrow();
  });
});
