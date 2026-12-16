import "server-only";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db/prisma";

export interface LegalItem {
  label: string;
  number: string;
  isPlaceholder: boolean;
}

export interface SiteSettings {
  org: {
    name: string;
    description: string;
    logoUrl: string | null;
    address: string | null;
  };
  contact: {
    whatsapp: string | null;
    email: string | null;
    website: string | null;
  };
  social: {
    instagram: string | null;
    facebook: string | null;
    youtube: string | null;
    tiktok: string | null;
  };
  legal: {
    items: LegalItem[];
  };
  banner: {
    isActive: boolean;
    text: string | null;
    linkUrl: string | null;
  };
}

export interface SiteSettingRow {
  key: string;
  value: unknown;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  org: {
    name: "Fund & Zakat",
    description:
      "Platform web filantropi Islam untuk penghimpunan dan penyaluran donasi, sedekah, wakaf, serta zakat.",
    logoUrl: null,
    address: null,
  },
  contact: {
    whatsapp: null,
    email: null,
    website: null,
  },
  social: {
    instagram: null,
    facebook: null,
    youtube: null,
    tiktok: null,
  },
  legal: {
    items: [],
  },
  banner: {
    isActive: false,
    text: null,
    linkUrl: null,
  },
};

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseLegalItems(value: unknown): LegalItem[] {
  if (!Array.isArray(value)) return [];
  const items: LegalItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const label = asNonEmptyString(record.label);
    const number = asNonEmptyString(record.number);
    if (!label || !number) continue;
    items.push({
      label,
      number,
      isPlaceholder: Boolean(record.isPlaceholder),
    });
  }
  return items;
}

/** Bentuk tautan WhatsApp aman dari nomor kontak (hanya digit, awalan 0 -> 62). */
export function sanitizeWhatsAppUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  }
  if (digits.length < 8 || digits.length > 16) return null;
  return `https://wa.me/${digits}`;
}

/** Validasi URL eksternal agar hanya https/http yang dijadikan tautan. */
export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeEmailHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return `mailto:${trimmed}`;
}

export function parseSiteSettings(rows: SiteSettingRow[]): SiteSettings {
  const map = new Map<string, unknown>(rows.map((row) => [row.key, row.value]));

  return {
    org: {
      name: asNonEmptyString(map.get("org.name")) ?? DEFAULT_SITE_SETTINGS.org.name,
      description:
        asNonEmptyString(map.get("org.description")) ??
        DEFAULT_SITE_SETTINGS.org.description,
      logoUrl: asNonEmptyString(map.get("org.logoUrl")),
      address: asNonEmptyString(map.get("org.address")),
    },
    contact: {
      whatsapp: asNonEmptyString(map.get("contact.whatsapp")),
      email: asNonEmptyString(map.get("contact.email")),
      website: asNonEmptyString(map.get("contact.website")),
    },
    social: {
      instagram: asNonEmptyString(map.get("social.instagram")),
      facebook: asNonEmptyString(map.get("social.facebook")),
      youtube: asNonEmptyString(map.get("social.youtube")),
      tiktok: asNonEmptyString(map.get("social.tiktok")),
    },
    legal: {
      items: parseLegalItems(map.get("legal.items")),
    },
    banner: {
      isActive: map.get("banner.isActive") === true,
      text: asNonEmptyString(map.get("banner.text")),
      linkUrl: sanitizeBannerLink(asNonEmptyString(map.get("banner.linkUrl"))),
    },
  };
}

function sanitizeBannerLink(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return sanitizeHttpUrl(raw);
}

/** Normalisasi objek SiteSettings (termasuk payload cache lama) agar selalu lengkap. */
export function normalizeSiteSettings(
  raw: Partial<SiteSettings> | null | undefined,
): SiteSettings {
  const org = raw?.org;
  const contact = raw?.contact;
  const social = raw?.social;
  const legal = raw?.legal;
  const banner = raw?.banner;

  return {
    org: {
      name: asNonEmptyString(org?.name) ?? DEFAULT_SITE_SETTINGS.org.name,
      description:
        asNonEmptyString(org?.description) ??
        DEFAULT_SITE_SETTINGS.org.description,
      logoUrl: asNonEmptyString(org?.logoUrl),
      address: asNonEmptyString(org?.address),
    },
    contact: {
      whatsapp: asNonEmptyString(contact?.whatsapp),
      email: asNonEmptyString(contact?.email),
      website: asNonEmptyString(contact?.website),
    },
    social: {
      instagram: asNonEmptyString(social?.instagram),
      facebook: asNonEmptyString(social?.facebook),
      youtube: asNonEmptyString(social?.youtube),
      tiktok: asNonEmptyString(social?.tiktok),
    },
    legal: {
      items: parseLegalItems(legal?.items),
    },
    banner: {
      isActive: banner?.isActive === true,
      text: asNonEmptyString(banner?.text),
      linkUrl: sanitizeBannerLink(asNonEmptyString(banner?.linkUrl)),
    },
  };
}

export interface SiteSettingsRepository {
  findAll: () => Promise<SiteSettingRow[]>;
}

const defaultRepo: SiteSettingsRepository = {
  findAll: () =>
    prisma.siteSetting.findMany({
      select: { key: true, value: true },
    }),
};

export async function fetchSiteSettings(
  repo: SiteSettingsRepository = defaultRepo,
): Promise<SiteSettings> {
  const rows = await repo.findAll();
  return parseSiteSettings(rows);
}

const getCachedSiteSettings = unstable_cache(
  async () => fetchSiteSettings(),
  ["site-settings-v2"],
  { tags: ["site-settings"], revalidate: 300 },
);

export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const cached = await getCachedSiteSettings();
    return normalizeSiteSettings(cached);
  } catch (error) {
    console.error(
      "[getSiteSettings] Gagal memuat pengaturan situs, menggunakan default:",
      error instanceof Error ? error.message : "Unknown error",
    );
    return normalizeSiteSettings(undefined);
  }
}
