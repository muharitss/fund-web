import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  parseSiteSettings,
  sanitizeEmailHref,
  sanitizeHttpUrl,
  sanitizeWhatsAppUrl,
} from "@/features/settings/services/get-site-settings";

vi.mock("@/lib/db/prisma", () => ({
  prisma: {},
}));

describe("site settings service", () => {
  it("returns safe neutral defaults when DB has no settings", async () => {
    const settings = await fetchSiteSettings({
      findAll: async () => [],
    });

    expect(settings).toEqual(DEFAULT_SITE_SETTINGS);
    expect(settings.org.name).toBe("Fund & Zakat");
    expect(settings.legal.items).toEqual([]);
  });

  it("parses legal placeholder flags and sanitizes contact URLs", () => {
    const parsed = parseSiteSettings([
      { key: "org.name", value: "Lembaga Amanah" },
      { key: "contact.whatsapp", value: "0812-3456-7890" },
      { key: "contact.email", value: "halo@amanah.org" },
      { key: "contact.website", value: "javascript:alert(1)" },
      {
        key: "legal.items",
        value: [
          { label: "SK Contoh", number: "DEMO-01", isPlaceholder: true },
        ],
      },
    ]);

    expect(parsed.org.name).toBe("Lembaga Amanah");
    expect(parsed.legal.items).toEqual([
      { label: "SK Contoh", number: "DEMO-01", isPlaceholder: true },
    ]);
    expect(sanitizeWhatsAppUrl(parsed.contact.whatsapp)).toBe(
      "https://wa.me/6281234567890",
    );
    expect(sanitizeEmailHref(parsed.contact.email)).toBe("mailto:halo@amanah.org");
    expect(sanitizeHttpUrl(parsed.contact.website)).toBeNull();
  });
});
