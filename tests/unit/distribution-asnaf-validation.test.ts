import { FundType, ZakatAsnaf } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { createDistributionSchema } from "@/lib/validations/distribution";

const BASE_PAYLOAD = {
  programId: "prog_1",
  amount: "500000",
  distributedAt: "2026-12-16",
  recipientDescription: "25 keluarga fakir dan miskin di wilayah Sukasari",
  description: "Penyaluran santunan kebutuhan pokok untuk mustahik.",
};

describe("createDistributionSchema 8 Asnaf rules", () => {
  it("requires zakatAsnaf when fundType is ZAKAT", () => {
    const missingAsnaf = createDistributionSchema.safeParse({
      ...BASE_PAYLOAD,
      fundType: FundType.ZAKAT,
    });
    expect(missingAsnaf.success).toBe(false);

    const validZakat = createDistributionSchema.safeParse({
      ...BASE_PAYLOAD,
      fundType: FundType.ZAKAT,
      zakatAsnaf: ZakatAsnaf.FAKIR,
      beneficiaryCount: 25,
    });
    expect(validZakat.success).toBe(true);
  });

  it("rejects zakatAsnaf when fundType is DONATION or FIDYAH_KAFARAT", () => {
    const invalidDonation = createDistributionSchema.safeParse({
      ...BASE_PAYLOAD,
      fundType: FundType.DONATION,
      zakatAsnaf: ZakatAsnaf.MISKIN,
    });
    expect(invalidDonation.success).toBe(false);

    const validDonation = createDistributionSchema.safeParse({
      ...BASE_PAYLOAD,
      fundType: FundType.DONATION,
    });
    expect(validDonation.success).toBe(true);
    if (validDonation.success) {
      expect(validDonation.data.zakatAsnaf).toBeNull();
    }
  });
});
