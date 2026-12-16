import {
  OrganizerType,
  VerificationDocumentType,
  VerificationStatus,
} from "@prisma/client";
import { z } from "zod";

export const organizerTypeSchema = z.nativeEnum(OrganizerType);
export const documentTypeSchema = z.nativeEnum(VerificationDocumentType);
export const verificationStatusFilterSchema = z.nativeEnum(VerificationStatus);
export const documentExpiryFilterSchema = z.enum(["EXPIRING", "EXPIRED"]);

export const updateDocumentExpirySchema = z.object({
  documentId: z.string().trim().min(1, "ID dokumen wajib diisi."),
  expiresAt: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine(
      (val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val),
      "Tanggal kedaluwarsa harus berformat YYYY-MM-DD.",
    ),
});

export const requestDocumentRenewalSchema = z.object({
  organizerId: z.string().trim().min(1, "ID organizer wajib diisi."),
  documentId: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  note: z
    .string()
    .trim()
    .min(10, "Pesan permintaan pembaruan minimal 10 karakter.")
    .max(500, "Pesan maksimal 500 karakter."),
});

const optionalWebsiteSchema = z
  .string()
  .trim()
  .max(200, "URL situs web maksimal 200 karakter.")
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined))
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    "URL situs web harus diawali http:// atau https://.",
  );

export const organizerProfileSchema = z.object({
  type: organizerTypeSchema,
  name: z
    .string()
    .trim()
    .min(3, "Nama organizer minimal 3 karakter.")
    .max(120, "Nama organizer maksimal 120 karakter."),
  description: z
    .string()
    .trim()
    .min(20, "Deskripsi minimal 20 karakter.")
    .max(1000, "Deskripsi maksimal 1000 karakter."),
  phone: z
    .string()
    .trim()
    .regex(
      /^(?:\+62|62|0)[0-9]{8,14}$/,
      "Nomor telepon tidak valid (contoh: 081234567890).",
    ),
  address: z
    .string()
    .trim()
    .min(10, "Alamat minimal 10 karakter.")
    .max(300, "Alamat maksimal 300 karakter."),
  websiteUrl: optionalWebsiteSchema,
});

export type OrganizerProfileInput = z.infer<typeof organizerProfileSchema>;

export const rejectOrganizerSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(10, "Alasan penolakan minimal 10 karakter.")
    .max(500, "Alasan penolakan maksimal 500 karakter."),
});

export const MAX_VERIFICATION_DOCUMENTS = 5;

export const DOC_TYPE_LABELS: Record<VerificationDocumentType, string> = {
  ID_CARD: "Kartu Identitas Penanggung Jawab",
  LEGAL_DOC: "Dokumen Legalitas Lembaga",
  SUPPORTING: "Dokumen Pendukung",
};
