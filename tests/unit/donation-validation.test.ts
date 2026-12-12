import { describe, expect, it } from "vitest";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import { createDonationSchema } from "@/lib/validations/donation";

describe("createDonationSchema", () => {
  const validPayload = {
    programId: "prog_123",
    amount: 50_000,
    donorName: "Ahmad Fauzi",
    donorEmail: "Ahmad@Example.com",
    isAnonymous: false,
    message: "Semoga berkah dan bermanfaat.",
  };

  it("accepts valid payload and normalizes email/text", () => {
    const res = createDonationSchema.safeParse(validPayload);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.donorEmail).toBe("ahmad@example.com");
      expect(res.data.amount).toBe(50_000);
    }
  });

  it("rejects amount below min, above max, or non-integer", () => {
    expect(
      createDonationSchema.safeParse({
        ...validPayload,
        amount: DONATION_MIN_AMOUNT - 1,
      }).success,
    ).toBe(false);

    expect(
      createDonationSchema.safeParse({
        ...validPayload,
        amount: DONATION_MAX_AMOUNT + 1,
      }).success,
    ).toBe(false);

    expect(
      createDonationSchema.safeParse({
        ...validPayload,
        amount: 50000.5,
      }).success,
    ).toBe(false);
  });

  it("requires at least email or valid Indonesian phone number", () => {
    const noContact = createDonationSchema.safeParse({
      programId: "prog_123",
      amount: 25_000,
      donorName: "Budi",
      isAnonymous: false,
    });
    expect(noContact.success).toBe(false);

    const phoneOnly = createDonationSchema.safeParse({
      programId: "prog_123",
      amount: 25_000,
      donorName: "Budi",
      donorPhone: "0812-3456-7890",
      isAnonymous: true,
    });
    expect(phoneOnly.success).toBe(true);
    if (phoneOnly.success) {
      expect(phoneOnly.data.donorPhone).toBe("081234567890");
    }

    const badPhone = createDonationSchema.safeParse({
      programId: "prog_123",
      amount: 25_000,
      donorName: "Budi",
      donorPhone: "12345",
      isAnonymous: false,
    });
    expect(badPhone.success).toBe(false);
  });

  it("rejects unknown fields such as status, paidAt, or userId", () => {
    const withStatus = createDonationSchema.safeParse({
      ...validPayload,
      status: "PAID",
    });
    expect(withStatus.success).toBe(false);

    const withUserId = createDonationSchema.safeParse({
      ...validPayload,
      userId: "user_spoof",
    });
    expect(withUserId.success).toBe(false);
  });

  it("trims control chars and enforces message max length", () => {
    const withControl = createDonationSchema.safeParse({
      ...validPayload,
      message: "  Semoga\u0000 sehat  ",
    });
    expect(withControl.success).toBe(true);
    if (withControl.success) {
      expect(withControl.data.message).toBe("Semoga sehat");
    }

    const tooLong = createDonationSchema.safeParse({
      ...validPayload,
      message: "a".repeat(301),
    });
    expect(tooLong.success).toBe(false);
  });
});
