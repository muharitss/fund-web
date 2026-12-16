import { describe, expect, it } from "vitest";
import { DONATION_MAX_AMOUNT } from "@/config/donation";
import { createDonationSchema } from "@/lib/validations/donation";
import {
  calculatePackageAmount,
  parsePackagesJson,
} from "@/lib/validations/program-package";

describe("program package calculation & validation", () => {
  it("computes exact unitAmount * quantity without float drift", () => {
    const res = calculatePackageAmount("150000.00", 3);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.totalAmount).toBe(450_000);
      expect(res.unitAmountStr).toBe("150000");
    }
  });

  it("rejects out-of-range quantities and totals exceeding DONATION_MAX_AMOUNT", () => {
    expect(calculatePackageAmount(100_000, 0).ok).toBe(false);
    expect(calculatePackageAmount(100_000, 1.5).ok).toBe(false);
    expect(
      calculatePackageAmount(DONATION_MAX_AMOUNT, 2).ok,
    ).toBe(false);
  });

  it("validates createDonationSchema with packageId + packageQuantity without requiring amount", () => {
    const okPkg = createDonationSchema.safeParse({
      programId: "prog_1",
      packageId: "pkg_1",
      packageQuantity: 2,
      donorName: "Ahmad",
      donorEmail: "ahmad@example.com",
      isAnonymous: false,
    });
    expect(okPkg.success).toBe(true);

    const missingQty = createDonationSchema.safeParse({
      programId: "prog_1",
      packageId: "pkg_1",
      donorName: "Ahmad",
      donorEmail: "ahmad@example.com",
      isAnonymous: false,
    });
    expect(missingQty.success).toBe(false);
  });

  it("parses packagesJson safely and rejects invalid JSON", () => {
    expect(parsePackagesJson("{bad").ok).toBe(false);
    const parsed = parsePackagesJson(
      JSON.stringify([
        {
          title: "Paket 1 Mushaf",
          unitLabel: "mushaf",
          unitAmount: 100_000,
          isActive: true,
        },
      ]),
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.packages).toHaveLength(1);
      expect(parsed.packages?.[0]?.sortOrder).toBe(0);
    }
  });
});
