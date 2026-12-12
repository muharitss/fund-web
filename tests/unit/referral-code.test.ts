import { describe, expect, it } from "vitest";
import {
  generateReferralCode,
  generateUniqueReferralCode,
  REFERRAL_CODE_ALPHABET,
} from "@/features/fundraisers/services/generate-referral-code";

describe("fundraiser referral code generator", () => {
  it("generates 8-character uppercase codes without ambiguous characters", () => {
    for (let i = 0; i < 30; i += 1) {
      const code = generateReferralCode();
      expect(code).toHaveLength(8);
      expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/);
      expect(code).not.toMatch(/[01OIL]/);
      for (const ch of code) {
        expect(REFERRAL_CODE_ALPHABET).toContain(ch);
      }
    }
  });

  it("retries on collision until a unique code is produced", async () => {
    const taken = new Set(["AAAAAAAA"]);
    let callCount = 0;
    const unique = await generateUniqueReferralCode(
      async (code) => taken.has(code),
      8,
      () => {
        callCount += 1;
        return callCount === 1 ? "AAAAAAAA" : "BBBBBBBB";
      },
    );
    expect(unique).toBe("BBBBBBBB");
    expect(callCount).toBe(2);
  });
});
