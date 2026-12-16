import { FundType, LedgerEntryType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { handleFinanceReportExportRequest } from "@/features/ledger/services/handle-finance-report-export";
import {
  getPeriodicFinanceReport,
  type PeriodicReportRepository,
} from "@/features/ledger/services/get-periodic-finance-report";
import { ForbiddenError } from "@/lib/auth/guards";
import { toMoneyCents } from "@/lib/utils/money";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

function makeRepo(): PeriodicReportRepository {
  return {
    findFilterOptions: async () => ({
      categories: [{ id: "cat-1", name: "Wakaf" }],
      organizers: [{ id: "org-1", name: "Lembaga Amanah" }],
    }),
    findMatchingPrograms: async () => [
      {
        id: "prog-1",
        title: "=SUM(1,2) Wakaf Sumur",
        categoryName: "Wakaf",
        organizerName: "Lembaga Amanah",
      },
    ],
    findLedgerEntries: async ({ endUtc }) =>
      [
        // Sebelum periode (opening balance): +100000.50 DONATION, +200000 ZAKAT
        {
          entryType: LedgerEntryType.DONATION_IN,
          fundType: FundType.DONATION,
          amount: "100000.50",
          programId: "prog-1",
          createdAt: new Date("2026-11-30T16:59:59.000Z"), // 23:59:59 WIB Nov 30
        },
        {
          entryType: LedgerEntryType.ZAKAT_IN,
          fundType: FundType.ZAKAT,
          amount: "200000",
          programId: null,
          createdAt: new Date("2026-11-30T16:00:00.000Z"),
        },
        // Awal Desember WIB (2026-11-30T17:00:00.000Z = 2026-12-01 00:00 WIB)
        {
          entryType: LedgerEntryType.DONATION_IN,
          fundType: FundType.DONATION,
          amount: "50000.25",
          programId: "prog-1",
          createdAt: new Date("2026-11-30T17:00:00.000Z"),
        },
        {
          entryType: LedgerEntryType.ADJUSTMENT,
          fundType: FundType.DONATION,
          amount: "2500.25",
          programId: "prog-1",
          createdAt: new Date("2026-12-05T05:00:00.000Z"),
        },
        {
          entryType: LedgerEntryType.REFUND_OUT,
          fundType: FundType.DONATION,
          amount: "-10000",
          programId: "prog-1",
          createdAt: new Date("2026-12-06T05:00:00.000Z"),
        },
        {
          entryType: LedgerEntryType.WITHDRAWAL_OUT,
          fundType: FundType.DONATION,
          amount: "-40000",
          programId: "prog-1",
          createdAt: new Date("2026-12-10T05:00:00.000Z"),
        },
        {
          entryType: LedgerEntryType.ZAKAT_IN,
          fundType: FundType.ZAKAT,
          amount: "350000",
          programId: null,
          createdAt: new Date("2026-12-12T05:00:00.000Z"),
        },
        // Setelah akhir periode (tidak boleh masuk)
        {
          entryType: LedgerEntryType.DONATION_IN,
          fundType: FundType.DONATION,
          amount: "999999",
          programId: "prog-1",
          createdAt: new Date("2026-12-31T17:00:00.000Z"), // 2027-01-01 00:00 WIB
        },
      ].filter((e) => e.createdAt <= endUtc),
    findPeriodProgramMetrics: async () => ({
      paidDonations: new Map([["prog-1", { amount: "50000.25", count: 1 }]]),
      withdrawalsPaid: new Map([["prog-1", "40000"]]),
      distributionsRecorded: new Map([["prog-1", "30000"]]),
      programBalances: new Map([["prog-1", "102501"]]),
    }),
  };
}

describe("Periodic finance report & export integration", () => {
  it("computes exact Decimal cashflow invariants and separates DONATION vs ZAKAT with WIB->UTC conversion", async () => {
    const report = await getPeriodicFinanceReport(
      { dateFrom: "2026-12-01", dateTo: "2026-12-31" },
      { repo: makeRepo() },
    );

    expect(report.startUtc.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(report.endUtc.toISOString()).toBe("2026-12-31T16:59:59.999Z");

    // DONATION: opening 100000.50 + inflow 50000.25 + adj/refund -7499.75 + outflow -40000 = 102501
    expect(report.donationCashflow.openingBalance).toBe("100000.50");
    expect(report.donationCashflow.inflow).toBe("50000.25");
    expect(report.donationCashflow.adjustmentsAndRefunds).toBe("-7499.75");
    expect(report.donationCashflow.outflow).toBe("-40000");
    expect(report.donationCashflow.closingBalance).toBe("102501");

    const donExact =
      toMoneyCents(report.donationCashflow.openingBalance) +
      toMoneyCents(report.donationCashflow.inflow) +
      toMoneyCents(report.donationCashflow.adjustmentsAndRefunds) +
      toMoneyCents(report.donationCashflow.outflow);
    expect(donExact).toBe(toMoneyCents(report.donationCashflow.closingBalance));

    // ZAKAT: terpisah penuh (opening 200000 + inflow 350000 = 550000)
    expect(report.zakatCashflow.openingBalance).toBe("200000");
    expect(report.zakatCashflow.inflow).toBe("350000");
    expect(report.zakatCashflow.closingBalance).toBe("550000");
  });

  it("blocks non-FINANCE roles (403) and exports sanitized CSV + PDF with AuditLog for FINANCE/SUPER_ADMIN", async () => {
    const denied = await handleFinanceReportExportRequest(
      new Request(
        "http://localhost/api/admin/reports/export?dateFrom=2026-12-01&dateTo=2026-12-31&format=csv",
      ),
      {
        requirePermission: async () => {
          throw new ForbiddenError();
        },
      },
    );
    expect(denied.status).toBe(403);

    const writeExportAudit = vi.fn().mockResolvedValue(undefined);
    const csvRes = await handleFinanceReportExportRequest(
      new Request(
        "http://localhost/api/admin/reports/export?dateFrom=2026-12-01&dateTo=2026-12-31&format=csv",
      ),
      {
        requirePermission: async () => ({ id: "adm-fin" }),
        repo: makeRepo(),
        writeExportAudit,
      },
    );

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText).toContain("DONATION (Donasi/Sedekah/Wakaf)");
    expect(csvText).toContain("ZAKAT (Terpisah)");
    expect(csvText).toContain(`"'=SUM(1,2) Wakaf Sumur"`);
    expect(writeExportAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "adm-fin",
        after: expect.objectContaining({ format: "csv" }),
      }),
    );

    const pdfRes = await handleFinanceReportExportRequest(
      new Request(
        "http://localhost/api/admin/reports/export?dateFrom=2026-12-01&dateTo=2026-12-31&format=pdf",
      ),
      {
        requirePermission: async () => ({ id: "adm-fin" }),
        repo: makeRepo(),
        getOrgName: async () => "Lembaga Demo",
        writeExportAudit,
      },
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toBe("application/pdf");
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});
