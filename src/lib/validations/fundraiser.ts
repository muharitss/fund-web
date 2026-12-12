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
