import { z } from "zod";

export const requestWithdrawalSchema = z.object({
  programId: z.string().trim().min(1, "Program wajib dipilih."),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, "Nominal pencairan harus angka positif.")
    .refine((v) => Number(v) >= 10_000, "Nominal pencairan minimal Rp 10.000."),
  purpose: z
    .string()
    .trim()
    .min(20, "Tujuan pencairan minimal 20 karakter.")
    .max(1000, "Tujuan pencairan maksimal 1000 karakter."),
  bankName: z
    .string()
    .trim()
    .min(2, "Nama bank wajib diisi.")
    .max(80, "Nama bank maksimal 80 karakter."),
  accountNumber: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine(
      (v) => /^\d{6,25}$/.test(v),
      "Nomor rekening harus terdiri dari 6 sampai 25 digit angka.",
    ),
  accountHolder: z
    .string()
    .trim()
    .min(2, "Nama pemilik rekening wajib diisi.")
    .max(120, "Nama pemilik rekening maksimal 120 karakter."),
});

export const rejectWithdrawalSchema = z.object({
  withdrawalId: z.string().trim().min(1),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan penolakan minimal 10 karakter.")
    .max(500, "Alasan penolakan maksimal 500 karakter."),
});

export const markWithdrawalPaidSchema = z.object({
  withdrawalId: z.string().trim().min(1),
  transferReference: z
    .string()
    .trim()
    .min(3, "Nomor referensi transfer minimal 3 karakter.")
    .max(120, "Nomor referensi transfer maksimal 120 karakter."),
  paidAt: z.coerce.date(),
});
