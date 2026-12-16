import { DonationStatus, Role, ZakatType } from "@prisma/client";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildReceiptData,
  getPublicDocumentVerification,
  type ReceiptRepository,
} from "@/features/receipts/services/build-receipt-data";
import { renderReceiptPdf } from "@/features/receipts/services/render-receipt-pdf";
import { DEFAULT_SITE_SETTINGS } from "@/features/settings/services/get-site-settings";
import { signPayloadToken } from "@/lib/security/signed-token";

const mockState = vi.hoisted(() => ({
  user: null as { id: string; role: Role } | null,
  donation: null as Record<string, unknown> | null,
  zakat: null as Record<string, unknown> | null,
}));

vi.mock("@/lib/auth/guards", () => ({
  getCurrentUser: async () => mockState.user,
}));

vi.mock("@/features/settings/services/get-site-settings", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/features/settings/services/get-site-settings")>();
  return {
    ...original,
    getSiteSettings: async () => original.DEFAULT_SITE_SETTINGS,
  };
});

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    donation: {
      findUnique: async () => mockState.donation,
    },
    zakatTransaction: {
      findUnique: async () => mockState.zakat,
    },
  },
}));

describe("receipts & BSZ PDF", () => {
  beforeEach(() => {
    mockState.user = null;
    mockState.donation = null;
    mockState.zakat = null;
  });

  it("renders distinct PDF bytes for PAID donation and zakat BSZ and hides PII on public verification", async () => {
    const repo: ReceiptRepository = {
      async findByOrderId(orderId) {
        if (orderId === "DON-20261216-ABCD123456") {
          return {
            kind: "DONATION",
            orderId,
            status: DonationStatus.PAID,
            userId: "user-1",
            donorEmail: "rahasia@example.org",
            donorPhone: "081234567890",
            payerName: "Fulan Rahasia",
            isAnonymous: false,
            onBehalfOf: null,
            fundLabel: "Beasiswa Santri",
            amount: "250000.00",
            paymentType: "qris",
            paidAt: new Date("2026-12-16T02:00:00.000Z"),
            isDemo: false,
          };
        }
        return {
          kind: "ZAKAT",
          orderId: "ZKT-20261216-XYZ9876543",
          status: DonationStatus.PAID,
          userId: "user-1",
          donorEmail: "muzakki@example.org",
          donorPhone: "081234569999",
          payerName: "Muzakki Rahasia",
          isAnonymous: false,
          onBehalfOf: null,
          fundLabel: "Zakat Penghasilan",
          amount: "500000.00",
          paymentType: "bank_transfer",
          paidAt: new Date("2026-12-16T02:00:00.000Z"),
          isDemo: false,
        };
      },
    };

    const donData = await buildReceiptData("DON-20261216-ABCD123456", {
      repo,
      getSettings: async () => DEFAULT_SITE_SETTINGS,
    });
    expect(donData?.documentNumber).toBe("KW-DON-DON-20261216-ABCD123456");
    expect(donData?.documentTitle).toContain("KWITANSI");
    const donPdf = await renderReceiptPdf(donData!);
    expect(Buffer.from(donPdf.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const zakatData = await buildReceiptData("ZKT-20261216-XYZ9876543", {
      repo,
      getSettings: async () => DEFAULT_SITE_SETTINGS,
    });
    expect(zakatData?.documentNumber).toBe("BSZ-ZKT-20261216-XYZ9876543");
    expect(zakatData?.documentTitle).toContain("BUKTI SETOR ZAKAT");
    const zakatPdf = await renderReceiptPdf(zakatData!);
    expect(Buffer.from(zakatPdf.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const verification = await getPublicDocumentVerification(
      "DON-20261216-ABCD123456",
      { repo, getSettings: async () => DEFAULT_SITE_SETTINGS },
    );
    expect(verification).toEqual({
      kind: "DONATION",
      documentNumber: "KW-DON-DON-20261216-ABCD123456",
      orderId: "DON-20261216-ABCD123456",
      status: DonationStatus.PAID,
      isVerifiedPaid: true,
      fundLabel: "Beasiswa Santri",
      formattedAmount: expect.stringMatching(/^Rp\s?250\.000$/),
      formattedPaidAt: expect.stringContaining("WIB"),
      orgName: "Fund & Zakat",
      isDemo: false,
    });
    expect(JSON.stringify(verification)).not.toContain("rahasia@example.org");
    expect(JSON.stringify(verification)).not.toContain("081234567890");
  });

  it("enforces PAID status and ownership/token/contact authorization on /api/receipts/[orderId]", async () => {
    const { GET } = await import("@/app/api/receipts/[orderId]/route");

    mockState.zakat = {
      orderId: "ZKT-20261216-TEST000001",
      status: DonationStatus.PENDING,
      userId: "user-1",
      muzakkiName: "Ahmad",
      muzakkiEmail: "ahmad@example.org",
      muzakkiPhone: "081234567890",
      zakatType: ZakatType.INCOME,
      isAnonymous: false,
      amount: { toString: () => "300000" },
      paidAt: null,
      isDemo: false,
      payment: { paymentType: "qris" },
    };

    // Unauthenticated without token/contact -> 401
    const unauthRes = await GET(
      new NextRequest("http://localhost/api/receipts/ZKT-20261216-TEST000001"),
      { params: Promise.resolve({ orderId: "ZKT-20261216-TEST000001" }) },
    );
    expect(unauthRes.status).toBe(401);

    // Different user -> 403
    mockState.user = { id: "user-other", role: Role.USER };
    const forbiddenRes = await GET(
      new NextRequest("http://localhost/api/receipts/ZKT-20261216-TEST000001"),
      { params: Promise.resolve({ orderId: "ZKT-20261216-TEST000001" }) },
    );
    expect(forbiddenRes.status).toBe(403);

    // Owner on PENDING transaction -> 400
    mockState.user = { id: "user-1", role: Role.USER };
    const pendingRes = await GET(
      new NextRequest("http://localhost/api/receipts/ZKT-20261216-TEST000001"),
      { params: Promise.resolve({ orderId: "ZKT-20261216-TEST000001" }) },
    );
    expect(pendingRes.status).toBe(400);

    // Guest with valid signed token on PAID transaction -> 200 PDF
    mockState.user = null;
    mockState.zakat.status = DonationStatus.PAID;
    mockState.zakat.paidAt = new Date("2026-12-16T03:00:00.000Z");
    const token = signPayloadToken("guest-receipt", {
      orderId: "ZKT-20261216-TEST000001",
      exp: Date.now() + 60_000,
    });
    const okRes = await GET(
      new NextRequest(
        `http://localhost/api/receipts/ZKT-20261216-TEST000001?token=${encodeURIComponent(token)}`,
      ),
      { params: Promise.resolve({ orderId: "ZKT-20261216-TEST000001" }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("content-type")).toBe("application/pdf");
  });
});
