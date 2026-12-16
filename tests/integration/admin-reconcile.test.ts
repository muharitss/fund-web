import { DonationStatus, Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as adminReconcilePost } from "@/app/api/admin/reconcile/route";
import { GET as adminExportGet } from "@/app/api/admin/transactions/export/route";

const {
  mockRequireRole,
  mockReconcileTransaction,
  mockAuditCreate,
  mockDonationFindMany,
} = vi.hoisted(() => ({
  mockRequireRole: vi.fn(),
  mockReconcileTransaction: vi.fn(),
  mockAuditCreate: vi.fn(),
  mockDonationFindMany: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/auth/guards", () => {
  class UnauthorizedError extends Error {
    readonly statusCode = 401;
  }
  class ForbiddenError extends Error {
    readonly statusCode = 403;
  }
  return {
    UnauthorizedError,
    ForbiddenError,
    requireRole: mockRequireRole,
    requireAdminPermission: mockRequireRole,
  };
});

vi.mock("@/features/payments/services/reconcile", () => ({
  reconcileTransaction: mockReconcileTransaction,
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    auditLog: { create: mockAuditCreate },
    donation: { findMany: mockDonationFindMany },
    zakatTransaction: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));

describe("Admin reconcile & CSV export endpoints", () => {
  beforeEach(() => {
    mockRequireRole.mockReset();
    mockReconcileTransaction.mockReset();
    mockAuditCreate.mockReset();
    mockDonationFindMany.mockReset();
  });

  it("rejects non-admin access on reconcile and export", async () => {
    const { ForbiddenError } = await import("@/lib/auth/guards");
    mockRequireRole.mockRejectedValue(new ForbiddenError());

    const resReconcile = await adminReconcilePost(
      new Request("http://localhost/api/admin/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: "DON-123" }),
      }),
    );
    expect(resReconcile.status).toBe(403);

    const resExport = await adminExportGet(
      new Request("http://localhost/api/admin/transactions/export?type=donation"),
    );
    expect(resExport.status).toBe(403);
  });

  it("reconciles transaction and records audit log for admin", async () => {
    mockRequireRole.mockResolvedValue({ id: "admin-1", role: Role.ADMIN });
    mockReconcileTransaction.mockResolvedValue({
      ok: true,
      orderId: "DON-2026-001",
      status: DonationStatus.PAID,
      paymentType: "qris",
      paidAt: new Date("2026-12-12T10:00:00Z"),
    });
    mockAuditCreate.mockResolvedValue({});

    const res = await adminReconcilePost(
      new Request("http://localhost/api/admin/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: "DON-2026-001" }),
      }),
    );

    expect(res.status).toBe(200);
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "PAYMENT_RECONCILED_BY_ADMIN",
          entityId: "DON-2026-001",
        }),
      }),
    );
  });

  it("exports CSV with formula neutralization, masked anonymous donor, and audit log", async () => {
    mockRequireRole.mockResolvedValue({ id: "admin-1", role: Role.ADMIN });
    mockDonationFindMany.mockResolvedValue([
      {
        orderId: "DON-99",
        donorName: "=cmd()",
        isAnonymous: true,
        amount: "100000",
        status: DonationStatus.PAID,
        paidAt: new Date("2026-12-12T10:00:00Z"),
        createdAt: new Date("2026-12-12T09:50:00Z"),
        program: { title: "+Program Uji" },
      },
    ]);
    mockAuditCreate.mockResolvedValue({});

    const res = await adminExportGet(
      new Request("http://localhost/api/admin/transactions/export?type=donation"),
    );
    expect(res.status).toBe(200);
    const csv = await res.text();
    expect(csv).toContain('"Hamba Allah"');
    expect(csv).toContain(`"'+Program Uji"`);
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "ADMIN_DATA_EXPORTED",
        }),
      }),
    );
  });
});
