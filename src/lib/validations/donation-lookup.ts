import { z } from "zod";

const EMAIL_CHECK = z.string().email();

export const guestLookupSchema = z.object({
  orderId: z
    .string()
    .trim()
    .toUpperCase()
    .min(6, "Order ID minimal 6 karakter")
    .max(40, "Order ID maksimal 40 karakter")
    .regex(/^[A-Z0-9-]+$/, "Format Order ID tidak valid"),
  contact: z
    .string()
    .trim()
    .min(4, "Masukkan email atau 4 digit terakhir nomor WhatsApp")
    .max(120, "Input verifikasi terlalu panjang")
    .refine(
      (val) => {
        const digits = val.replace(/\D/g, "");
        return EMAIL_CHECK.safeParse(val.toLowerCase()).success || digits.length === 4;
      },
      "Gunakan email yang valid atau tepat 4 digit terakhir nomor WhatsApp",
    ),
});

export type GuestLookupInput = z.infer<typeof guestLookupSchema>;

export function matchesTransactionContact(
  contactInput: string,
  recordEmail: string | null | undefined,
  recordPhone: string | null | undefined,
): boolean {
  const trimmed = contactInput.trim();
  if (EMAIL_CHECK.safeParse(trimmed.toLowerCase()).success) {
    return (
      Boolean(recordEmail) &&
      recordEmail!.trim().toLowerCase() === trimmed.toLowerCase()
    );
  }
  const contactDigits = trimmed.replace(/\D/g, "");
  if (contactDigits.length !== 4 || !recordPhone) return false;
  const phoneDigits = recordPhone.replace(/\D/g, "");
  return phoneDigits.length >= 4 && phoneDigits.endsWith(contactDigits);
}
