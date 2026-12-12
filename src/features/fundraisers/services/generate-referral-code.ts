import { randomInt } from "node:crypto";
import { REFERRAL_CODE_LENGTH } from "@/config/fundraiser";

// Hindari karakter ambigu (0, O, 1, I, L) agar mudah dibaca dan diketik.
export const REFERRAL_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateReferralCode(
  length = REFERRAL_CODE_LENGTH,
  randomIntFn: (max: number) => number = (max) => randomInt(max),
): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += REFERRAL_CODE_ALPHABET[randomIntFn(REFERRAL_CODE_ALPHABET.length)];
  }
  return code;
}

export async function generateUniqueReferralCode(
  existsFn: (code: string) => Promise<boolean>,
  length = REFERRAL_CODE_LENGTH,
  generator: () => string = () => generateReferralCode(length),
): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = generator();
    if (!(await existsFn(candidate))) {
      return candidate;
    }
  }
  throw new Error("Gagal menghasilkan kode referral unik.");
}
