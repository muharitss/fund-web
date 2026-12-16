import { z } from "zod";

/** Normalisasi nomor telepon/WhatsApp Indonesia ke format angka internasional 62... */
export function normalizeIndonesianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  let normalized = digits;
  if (digits.startsWith("0")) {
    normalized = `62${digits.slice(1)}`;
  } else if (digits.startsWith("8")) {
    normalized = `62${digits}`;
  }

  if (!normalized.startsWith("62")) return null;
  if (normalized.length < 10 || normalized.length > 15) return null;
  return normalized;
}

const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v) => v === null || v.startsWith("https://"),
    "URL harus dimulai dengan https://.",
  );

const optionalLogoUrlSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v) => v === null || v.startsWith("https://") || v.startsWith("/"),
    "URL logo harus dimulai dengan https:// atau path lokal /.",
  );

export const legalItemSchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, "Label legalitas minimal 2 karakter.")
    .max(100, "Label legalitas maksimal 100 karakter."),
  number: z
    .string()
    .trim()
    .min(2, "Nomor legalitas minimal 2 karakter.")
    .max(120, "Nomor legalitas maksimal 120 karakter."),
  isPlaceholder: z.boolean().default(true),
});

export const siteSettingsInputSchema = z
  .object({
    orgName: z
      .string()
      .trim()
      .min(2, "Nama lembaga wajib diisi.")
      .max(120, "Nama lembaga maksimal 120 karakter."),
    orgDescription: z
      .string()
      .trim()
      .min(10, "Deskripsi lembaga minimal 10 karakter.")
      .max(1000, "Deskripsi lembaga maksimal 1000 karakter."),
    orgLogoUrl: optionalLogoUrlSchema,
    orgAddress: z
      .string()
      .trim()
      .max(300, "Alamat maksimal 300 karakter.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    contactWhatsapp: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    contactEmail: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null))
      .refine(
        (v) => v === null || z.string().email().safeParse(v).success,
        "Format email kontak tidak valid.",
      ),
    contactWebsite: optionalHttpsUrlSchema,
    socialInstagram: optionalHttpsUrlSchema,
    socialFacebook: optionalHttpsUrlSchema,
    socialYoutube: optionalHttpsUrlSchema,
    socialTiktok: optionalHttpsUrlSchema,
    legalItems: z.array(legalItemSchema).max(20).default([]),
    confirmLegalAccuracy: z.boolean().default(false),
    bannerIsActive: z.boolean().default(false),
    bannerText: z
      .string()
      .trim()
      .max(160, "Teks banner maksimal 160 karakter.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    bannerLinkUrl: optionalLogoUrlSchema,
  })
  .superRefine((data, ctx) => {
    if (data.contactWhatsapp) {
      const normalized = normalizeIndonesianPhone(data.contactWhatsapp);
      if (!normalized) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["contactWhatsapp"],
          message:
            "Nomor WhatsApp harus format Indonesia yang valid (mis. 0812... atau 62812...).",
        });
      }
    }

    const hasOfficialLegal = data.legalItems.some((item) => !item.isPlaceholder);
    if (hasOfficialLegal && !data.confirmLegalAccuracy) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmLegalAccuracy"],
        message:
          'Centang pernyataan "Data ini benar dan sah" untuk menyimpan legalitas resmi (non-placeholder).',
      });
    }
  });

export type SiteSettingsInput = z.infer<typeof siteSettingsInputSchema>;
