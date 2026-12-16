import { FundraiserApplicationStatus } from "@prisma/client";
import { z } from "zod";

const optionalSocialUrlSchema = z
  .string()
  .trim()
  .max(250, "URL media sosial maksimal 250 karakter.")
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined))
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    "URL media sosial harus diawali http:// atau https://.",
  );

export const fundraiserApplicationSchema = z
  .object({
    motivation: z
      .string()
      .trim()
      .min(20, "Motivasi bergabung minimal 20 karakter.")
      .max(500, "Motivasi bergabung maksimal 500 karakter."),
    socialMediaUrl: optionalSocialUrlSchema,
  })
  .strict();

export const rejectFundraiserSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(10, "Alasan penolakan minimal 10 karakter.")
    .max(500, "Alasan penolakan maksimal 500 karakter."),
});

export const trackReferralSchema = z.object({
  ref: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{4,40}$/, "Kode referral tidak valid."),
  programSlug: z.string().trim().min(1).max(160),
});

export const fundraiserStatusFilterSchema = z.nativeEnum(
  FundraiserApplicationStatus,
);

export function sanitizePlainText(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .trim();
}

export const personalCampaignSchema = z.object({
  referralId: z.string().trim().min(1, "ID kampanye referral wajib diisi."),
  customTitle: z
    .string()
    .optional()
    .transform((v) => {
      const clean = v ? sanitizePlainText(v) : "";
      return clean.length > 0 ? clean : null;
    })
    .refine(
      (v) => !v || v.length <= 100,
      "Judul ajakan personal maksimal 100 karakter.",
    ),
  personalStory: z
    .string()
    .optional()
    .transform((v) => {
      const clean = v ? sanitizePlainText(v) : "";
      return clean.length > 0 ? clean : null;
    })
    .refine(
      (v) => !v || v.length <= 600,
      "Cerita ajakan personal maksimal 600 karakter.",
    ),
  personalTarget: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => !v || (/^\d+$/.test(v) && Number(v) >= 10_000 && Number(v) <= 10_000_000_000),
      "Target pribadi minimal Rp 10.000 dan maksimal Rp 10.000.000.000.",
    ),
  isPublished: z.boolean().default(true),
});

export const moderatePersonalCampaignSchema = z
  .object({
    referralId: z.string().trim().min(1, "ID kampanye referral wajib diisi."),
    isPublished: z.boolean(),
    moderatedNote: z
      .string()
      .optional()
      .transform((v) => {
        const clean = v ? sanitizePlainText(v) : "";
        return clean.length > 0 ? clean : null;
      })
      .refine(
        (v) => !v || v.length <= 300,
        "Catatan moderasi maksimal 300 karakter.",
      ),
  })
  .refine(
    (data) => data.isPublished || (data.moderatedNote !== null && data.moderatedNote.length >= 5),
    {
      message: "Catatan moderasi minimal 5 karakter saat menonaktifkan kampanye.",
      path: ["moderatedNote"],
    },
  );
