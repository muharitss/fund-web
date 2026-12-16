import {
  DonationStatus,
  ProgramCategoryType,
  ProgramStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createDonation,
  type CreateDonationRepository,
} from "@/features/donations/services/create-donation";
import {
  buildReceiptData,
  type ReceiptRepository,
} from "@/features/receipts/services/build-receipt-data";
import { renderReceiptPdf } from "@/features/receipts/services/render-receipt-pdf";
import { DEFAULT_SITE_SETTINGS } from "@/features/settings/services/get-site-settings";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("wakaf pledge checkout & digital certificate integration", () => {
  it("requires wakaf pledge acceptance for WAKAF program, leaves SEDEKAH unaffected, and renders wakaf PDF only for PAID", async () => {
    const stored: Array<{
      id: string;
      orderId: string;
      wakafPledgeText: string | null;
      wakafAcceptedAt: Date | null;
    }> = [];

    const repo: CreateDonationRepository = {
      async findProgramById(id) {
        if (id === "prog_wakaf") {
          return {
            id: "prog_wakaf",
            title: "Wakaf Lahan Pesantren",
            status: ProgramStatus.ACTIVE,
            endDate: null,
            categoryType: ProgramCategoryType.WAKAF,
          };
        }
        if (id === "prog_sedekah") {
          return {
            id: "prog_sedekah",
            title: "Sedekah Pangan",
            status: ProgramStatus.ACTIVE,
            endDate: null,
            categoryType: ProgramCategoryType.SEDEKAH,
          };
        }
        return null;
      },
      async findByIdempotencyKey() {
        return null;
      },
      async createPendingDonation(input) {
        const id = `don_${stored.length + 1}`;
        stored.push({
          id,
          orderId: input.orderId,
          wakafPledgeText: input.wakafPledgeText ?? null,
          wakafAcceptedAt: input.wakafAcceptedAt ?? null,
        });
        return { id, orderId: input.orderId };
      },
    };

    const missingPledge = await createDonation(
      {
        programId: "prog_wakaf",
        amount: 250_000,
        donorName: "Umar",
        donorEmail: "umar@example.com",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.1" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(missingPledge.ok).toBe(false);
    if (!missingPledge.ok) {
      expect(missingPledge.statusCode).toBe(400);
      expect(missingPledge.fieldErrors?.wakafPledgeAccepted).toBeDefined();
    }

    const acceptedWakaf = await createDonation(
      {
        programId: "prog_wakaf",
        amount: 250_000,
        donorName: "Umar",
        donorEmail: "umar@example.com",
        isAnonymous: false,
        wakafPledgeAccepted: true,
      },
      { clientIp: "127.0.0.2" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(acceptedWakaf.ok).toBe(true);
    expect(stored[0]?.wakafPledgeText).toContain("Wakaf Lahan Pesantren");
    expect(stored[0]?.wakafAcceptedAt).toBeInstanceOf(Date);

    // Program non-WAKAF tidak terganggu
    const sedekahOk = await createDonation(
      {
        programId: "prog_sedekah",
        amount: 50_000,
        donorName: "Umar",
        donorEmail: "umar@example.com",
        isAnonymous: false,
      },
      { clientIp: "127.0.0.3" },
      { repo, rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(sedekahOk.ok).toBe(true);
    expect(stored[1]?.wakafPledgeText).toBeNull();

    const receiptRepo: ReceiptRepository = {
      async findByOrderId(orderId) {
        return {
          kind: "DONATION",
          orderId,
          status: DonationStatus.PAID,
          userId: "user_1",
          donorEmail: "umar@example.com",
          donorPhone: null,
          payerName: "Umar",
          isAnonymous: false,
          onBehalfOf: null,
          fundLabel: "Wakaf Lahan Pesantren",
          amount: "250000.00",
          paymentType: "qris",
          paidAt: new Date("2026-12-16T03:00:00Z"),
          isWakaf: true,
          wakafPledgeText: stored[0]!.wakafPledgeText,
          wakafAcceptedAt: stored[0]!.wakafAcceptedAt,
          isDemo: false,
        };
      },
    };

    const receipt = await buildReceiptData(stored[0]!.orderId, {
      repo: receiptRepo,
      getSettings: async () => DEFAULT_SITE_SETTINGS,
    });
    expect(receipt).not.toBeNull();
    expect(receipt?.documentNumber).toMatch(/^SWK-/);
    expect(receipt?.documentTitle).toBe("SERTIFIKAT WAKAF DIGITAL");

    const pdf = await renderReceiptPdf(receipt!);
    expect(pdf.byteLength).toBeGreaterThan(1000);
    expect(Buffer.from(pdf.slice(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});
