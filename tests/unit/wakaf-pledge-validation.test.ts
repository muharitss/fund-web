import { describe, expect, it } from "vitest";
import {
  buildWakafPledgeText,
  createDonationSchema,
} from "@/lib/validations/donation";

describe("wakaf pledge validation & text builder", () => {
  it("builds wakaf pledge text using onBehalfOf when provided", () => {
    const text = buildWakafPledgeText({
      wakifName: "Ahmad",
      onBehalfOf: "Almarhum Bapak Hasan",
      amount: 500_000,
      programTitle: "Wakaf Sumur Bor Pelosok",
    });

    expect(text).toContain("Almarhum Bapak Hasan");
    expect(text).toContain("500.000");
    expect(text).toContain("Wakaf Sumur Bor Pelosok");
    expect(text).not.toContain("Akta Ikrar Wakaf");
  });

  it("accepts wakafPledgeAccepted boolean in createDonationSchema", () => {
    const res = createDonationSchema.safeParse({
      programId: "prog_wakaf",
      amount: 100_000,
      donorName: "Ahmad",
      donorEmail: "ahmad@example.com",
      isAnonymous: false,
      wakafPledgeAccepted: true,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.wakafPledgeAccepted).toBe(true);
    }
  });
});
