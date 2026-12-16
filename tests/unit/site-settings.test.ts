import { afterEach, describe, expect, it, vi } from "vitest";

const mockFindMany = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    siteSetting: {
      findMany: mockFindMany,
    },
  },
}));

import {
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  getSiteSettings,
  normalizeSiteSettings,
  parseSiteSettings,
  sanitizeEmailHref,
  sanitizeHttpUrl,
  sanitizeWhatsAppUrl,
} from "@/features/settings/services/get-site-settings";

afterEach(() => {
  vi.restoreAllMocks();
  mockFindMany.mockReset();
});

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

  it("normalizes legacy cached settings missing banner without crashing", () => {
    const legacyCachedPayload = {
      org: {
        name: "Lembaga Demo Fund & Zakat",
        description: "Deskripsi demo",
        logoUrl: "/images/seed/logo-demo.svg",
        address: "Jl. Contoh No. 10",
      },
      contact: {
        whatsapp: null,
        email: "kontak@demo.fundzakat.test",
        website: "https://example.com/fund-zakat-demo",
      },
      social: {
        instagram: "https://example.com/instagram-demo",
        facebook: "https://example.com/facebook-demo",
        youtube: null,
        tiktok: null,
      },
      legal: {
        items: [
          {
            label: "Nomor izin operasional (CONTOH)",
            number: "CONTOH-DEMO-001",
            isPlaceholder: true,
          },
        ],
      },
    };

    const normalized = normalizeSiteSettings(legacyCachedPayload);

    expect(normalized.org.name).toBe("Lembaga Demo Fund & Zakat");
    expect(normalized.contact.email).toBe("kontak@demo.fundzakat.test");
    expect(normalized.legal.items).toHaveLength(1);
    expect(normalized.banner).toEqual({
      isActive: false,
      text: null,
      linkUrl: null,
    });
  });

  it("returns DEFAULT_SITE_SETTINGS when normalizing undefined", () => {
    expect(normalizeSiteSettings(undefined)).toEqual(DEFAULT_SITE_SETTINGS);
  });

  it("sanitizes banner.linkUrl in normalizeSiteSettings", () => {
    const withRelative = normalizeSiteSettings({
      banner: {
        isActive: true,
        text: "  Promo Ramadan  ",
        linkUrl: "/program",
      },
    });
    expect(withRelative.banner).toEqual({
      isActive: true,
      text: "Promo Ramadan",
      linkUrl: "/program",
    });

    const withUnsafe = normalizeSiteSettings({
      banner: {
        isActive: true,
        text: "Test",
        linkUrl: "javascript:alert(1)",
      },
    });
    expect(withUnsafe.banner.linkUrl).toBeNull();
  });

  it("falls back to DEFAULT_SITE_SETTINGS and logs sanitized error when DB fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFindMany.mockRejectedValueOnce(new Error("Can't reach database server"));

    const settings = await getSiteSettings();

    expect(settings).toEqual(DEFAULT_SITE_SETTINGS);
    expect(errorSpy).toHaveBeenCalledWith(
      "[getSiteSettings] Gagal memuat pengaturan situs, menggunakan default:",
      "Can't reach database server",
    );
  });
});
