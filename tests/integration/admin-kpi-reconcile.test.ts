import { DonationStatus, WebhookEventResult } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  computePlatformKpis,
  getAdminOverview,
  type AdminOverviewRepository,
} from "@/features/admin/services/get-overview";
import {
  listWebhookAnomalies,
  maskWebhookPayload,
  type WebhookAnomaliesRepository,
} from "@/features/payments/services/list-webhook-anomalies";

describe("Admin platform KPIs & webhook anomaly reconciliation", () => {
  it("computes conversion rate, median/average payment completion time, report coverage, and stagnant programs accurately", async () => {
    const kpis = computePlatformKpis({
      totalCheckouts30d: 10,
      paidCheckouts30d: 4,
      paymentDurationsMs: [
        2 * 60_000, // 2m
        4 * 60_000, // 4m
        6 * 60_000, // 6m
        20 * 60_000, // 20m
      ],
      activeProgramsCount: 4,
      activeProgramsWithReportCount: 3,
      webhookAnomalyCount: 2,
      stagnantPrograms: [
        {
          id: "prog-old",
          title: "Program Stagnan",
          createdAt: new Date("2026-10-01T00:00:00.000Z"),
        },
      ],
    });

    expect(kpis.checkoutConversionRatePct).toBe(40);
    expect(kpis.medianPaymentMinutes).toBe(5);
    expect(kpis.avgPaymentMinutes).toBe(8);
    expect(kpis.activeProgramsWithReportPct).toBe(75);
    expect(kpis.webhookAnomalyCount).toBe(2);
    expect(kpis.stagnantPrograms).toHaveLength(1);

    const repo: AdminOverviewRepository = {
      getDonationPaidSummary: async () => ({ totalAmount: "0", count: 0 }),
      getZakatPaidSummary: async () => ({ totalAmount: "0", count: 0 }),
      getOperationalCounts: async () => ({
        activePrograms: 4,
        pendingPrograms: 0,
        pendingOrganizers: 0,
        pendingWithdrawals: 0,
        pendingPrayers: 0,
      }),
      findPaidDonationsSince: async () => [],
      findRecentDonations: async () => [],
      findRecentZakat: async () => [],
      findOldestPendingPrograms: async () => [],
      findOldestPendingOrganizers: async () => [],
      findOldestPendingWithdrawals: async () => [],
      getProgramPaidComparisons: async () => [],
      getPlatformKpis: async () => kpis,
    };

    const overview = await getAdminOverview({ repo });
    expect(overview.kpis).toEqual(kpis);
  });

  it("masks sensitive webhook payload fields and lists ANOMALY/REJECTED events with payment status", async () => {
    const masked = maskWebhookPayload({
      order_id: "DON-ANOM-1",
      signature_key: "super-secret-sha512-signature",
      snap_token: "snap-secret",
      gross_amount: "100000.00",
    }) as Record<string, unknown>;

    expect(masked.signature_key).toBe("[REDACTED]");
    expect(masked.snap_token).toBe("[REDACTED]");
    expect(masked.order_id).toBe("DON-ANOM-1");

    const repo: WebhookAnomaliesRepository = {
      findEvents: async () => ({
        total: 2,
        anomalyCount: 1,
        rejectedCount: 1,
        rows: [
          {
            id: "wh-1",
            orderId: "DON-ANOM-1",
            transactionStatus: "settlement",
            providerTransactionId: "mid-1",
            statusCode: "200",
            signatureValid: true,
            result: WebhookEventResult.ANOMALY,
            payload: {
              order_id: "DON-ANOM-1",
              signature_key: "raw-sig-secret",
              gross_amount: "50000.00",
            },
            processedAt: null,
            createdAt: new Date("2026-12-16T01:00:00.000Z"),
          },
          {
            id: "wh-2",
            orderId: "DON-REJ-1",
            transactionStatus: "capture",
            providerTransactionId: null,
            statusCode: "200",
            signatureValid: false,
            result: WebhookEventResult.REJECTED,
            payload: { signature_key: "forged-sig" },
            processedAt: null,
            createdAt: new Date("2026-12-16T00:30:00.000Z"),
          },
        ],
      }),
      findPaymentsByOrderIds: async () => [
        {
          orderId: "DON-ANOM-1",
          status: DonationStatus.PENDING,
          grossAmount: "100000.00",
        },
      ],
    };

    const list = await listWebhookAnomalies({}, { repo });
    expect(list.counts).toEqual({ anomaly: 1, rejected: 1 });
    expect(list.items).toHaveLength(2);
    expect(list.items[0]?.paymentStatus).toBe(DonationStatus.PENDING);
    expect(list.items[0]?.maskedPayload).toMatchObject({
      order_id: "DON-ANOM-1",
      signature_key: "[REDACTED]",
    });
    expect(list.items[1]?.signatureValid).toBe(false);
    expect(list.items[1]?.paymentStatus).toBeNull();
  });
});
