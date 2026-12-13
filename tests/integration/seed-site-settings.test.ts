import { describe, expect, it } from "vitest";
import { parseSiteSettings } from "@/features/settings/services/get-site-settings";
import {
  DEMO_SITE_SETTINGS,
  seedSiteSettings,
} from "../../prisma/seed/site-settings";

describe("seed site settings integration", () => {
  it("mengisi semua kunci secara aman dengan penanda demo/placeholder tanpa kontak nyata", () => {
    const parsed = parseSiteSettings(DEMO_SITE_SETTINGS);

    expect(parsed.org.name).toContain("Demo");
    expect(parsed.org.logoUrl).toBe("/images/seed/logo-demo.svg");
    expect(parsed.contact.whatsapp).toBeNull();
    expect(parsed.contact.email).toMatch(/@demo\.fundzakat\.test$/);
    expect(parsed.contact.website).toMatch(/^https:\/\/example\.com\//);
    expect(parsed.legal.items.length).toBeGreaterThan(0);

    for (const item of parsed.legal.items) {
      expect(item.isPlaceholder).toBe(true);
      expect(item.label).toContain("CONTOH");
    }
  });

  it("melewati penanaman data demo saat NODE_ENV=production", async () => {
    let called = false;
    const fakePrisma = {
      siteSetting: {
        upsert: async () => {
          called = true;
        },
      },
    } as never;

    await seedSiteSettings(fakePrisma, "admin_1", {
      NODE_ENV: "production",
    } as NodeJS.ProcessEnv);
    expect(called).toBe(false);
  });
});
