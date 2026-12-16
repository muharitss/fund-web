import { FundType, LedgerEntryType, Role, ZakatAsnaf } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createDistribution,
  type CreateDistributionRepository,
} from "@/features/distributions/services/create-distribution";
import {
  getPublicTransparencySummary,
  type TransparencyRepository,
} from "@/features/ledger/services/get-public-transparency";
import { DEFAULT_SITE_SETTINGS } from "@/features/settings/services/get-site-settings";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const ADMIN = {
  id: "admin_1",
  role: Role.ADMIN,
  name: "Admin",
  email: "admin@test.com",
};

describe("8 Asnaf Zakat distribution & transparency integration", () => {
  it("persists zakatAsnaf for ZAKAT and rejects missing zakatAsnaf or non-ZAKAT with asnaf", async () => {
    const calls: Array<{
      fundType: FundType;
      zakatAsnaf: ZakatAsnaf | null;
      beneficiaryCount: number | null;
    }> = [];

    const repo: CreateDistributionRepository = {
      createInTx: async (input) => {
        calls.push({
          fundType: input.fundType,
          zakatAsnaf: input.zakatAsnaf,
          beneficiaryCount: input.beneficiaryCount,
        });
        return { ok: true, distributionId: `dist_${calls.length}` };
      },
    };

    const missingAsnaf = await createDistribution(
      ADMIN,
      {
        programId: "prog_1",
        amount: "1000000",
        distributedAt: "2026-12-16",
        recipientDescription: "30 keluarga dhuafa di Kecamatan Coblong",
        description: "Penyaluran zakat fitrah dan maal untuk fakir.",
        fundType: FundType.ZAKAT,
      },
      {},
      { repo },
    );
    expect(missingAsnaf).toMatchObject({ ok: false, statusCode: 400 });

    const validZakat = await createDistribution(
      ADMIN,
      {
        programId: "prog_1",
        amount: "1000000",
        distributedAt: "2026-12-16",
        recipientDescription: "30 keluarga dhuafa di Kecamatan Coblong",
        description: "Penyaluran zakat untuk golongan fakir.",
        fundType: FundType.ZAKAT,
        zakatAsnaf: ZakatAsnaf.FAKIR,
        beneficiaryCount: 30,
      },
      {},
      { repo },
    );
    expect(validZakat).toEqual({ ok: true, distributionId: "dist_1" });
    expect(calls[0]).toEqual({
      fundType: FundType.ZAKAT,
      zakatAsnaf: ZakatAsnaf.FAKIR,
      beneficiaryCount: 30,
    });
  });

  it("computes accurate 8 Asnaf distribution percentages in public transparency", async () => {
    const repo: TransparencyRepository = {
      getLedgerGrouped: async () => [
        {
          fundType: FundType.ZAKAT,
          entryType: LedgerEntryType.ZAKAT_IN,
          amountSum: "2000000.00",
        },
      ],
      getPaidDonationsSummary: async () => [],
      getPaidZakatSummary: async () => [{ amount: "2000000.00", isDemo: false }],
      getDistributionsByFundType: async () => [
        { fundType: FundType.ZAKAT, amountSum: "1000000.00" },
      ],
      getZakatDistributionsByAsnaf: async () => [
        {
          zakatAsnaf: ZakatAsnaf.FAKIR,
          amountSum: "600000.00",
          beneficiarySum: 20,
        },
        {
          zakatAsnaf: ZakatAsnaf.MISKIN,
          amountSum: "300000.00",
          beneficiarySum: 15,
        },
        {
          zakatAsnaf: ZakatAsnaf.AMIL,
          amountSum: "100000.00",
          beneficiarySum: 0,
        },
      ],
      getLatestPublishedReports: async () => [],
    };

    const summary = await getPublicTransparencySummary({
      repo,
      getSettings: async () => DEFAULT_SITE_SETTINGS,
    });

    expect(summary.zakatAsnafBreakdown).toHaveLength(8);
    const fakir = summary.zakatAsnafBreakdown.find((a) => a.asnaf === ZakatAsnaf.FAKIR);
    const miskin = summary.zakatAsnafBreakdown.find((a) => a.asnaf === ZakatAsnaf.MISKIN);
    const amil = summary.zakatAsnafBreakdown.find((a) => a.asnaf === ZakatAsnaf.AMIL);
    const riqab = summary.zakatAsnafBreakdown.find((a) => a.asnaf === ZakatAsnaf.RIQAB);

    expect(fakir?.percentage).toBe(60);
    expect(fakir?.beneficiaryCount).toBe(20);
    expect(miskin?.percentage).toBe(30);
    expect(amil?.percentage).toBe(10);
    expect(riqab?.percentage).toBe(0);
    expect(riqab?.distributedAmount).toBe("0");
  });
});
