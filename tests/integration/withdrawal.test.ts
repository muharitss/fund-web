import { FundType, LedgerEntryType, ProgramCategoryType, Role, WithdrawalStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getProgramAvailableBalance,
  type BalanceQueryClient,
} from "@/features/withdrawals/services/get-available-balance";
import {
  markWithdrawalPaid,
  type MarkPaidRepository,
} from "@/features/withdrawals/services/mark-paid";
import {
  cancelWithdrawal,
  requestWithdrawal,
  type RequestWithdrawalRepository,
} from "@/features/withdrawals/services/request-withdrawal";
import {
  approveWithdrawal,
  rejectWithdrawal,
  type ReviewWithdrawalRepository,
} from "@/features/withdrawals/services/review-withdrawal";

const ORG_USER = { id: "org-user-1", role: Role.ORGANIZER, name: "Org", email: "org@test.com" };
const ADMIN_1 = { id: "admin-1", role: Role.ADMIN, name: "Admin 1", email: "a1@test.com" };
const ADMIN_2 = { id: "admin-2", role: Role.ADMIN, name: "Admin 2", email: "a2@test.com" };

describe("Withdrawal balance, concurrency, IDOR & ledger", () => {
  it("computes available balance from ledger minus PENDING/APPROVED/PAID withdrawals", async () => {
    const client: BalanceQueryClient = {
      financialLedger: {
        aggregate: async () => ({ _sum: { amount: "500000.00" } }),
      },
      withdrawal: {
        aggregate: async () => ({ _sum: { amount: "200000.00" } }),
      },
    };

    const balance = await getProgramAvailableBalance(client, "prog-1");
    expect(balance).toEqual({
      netDonationLedger: "500000",
      reservedWithdrawals: "200000",
      availableBalance: "300000",
    });
  });

  it("prevents concurrent withdrawal requests from exceeding available balance", async () => {
    let available = 150_000;
    let lockChain = Promise.resolve();

    const repo: RequestWithdrawalRepository = {
      requestInTx: async (input) => {
        // Simulasikan penguncian baris program (FOR UPDATE) di DB.
        const release = lockChain;
        let resolveNext!: () => void;
        lockChain = new Promise<void>((r) => {
          resolveNext = r;
        });
        await release;
        try {
          const requested = Number(input.amount);
          if (requested > available) {
            return {
              ok: false,
              statusCode: 409,
              message: "Nominal pengajuan melebihi saldo pencatatan internal tersedia.",
            };
          }
          available -= requested;
          return { ok: true, withdrawalId: `wd-${available}` };
        } finally {
          resolveNext();
        }
      },
      cancelInTx: vi.fn(),
    };

    const payload = {
      programId: "prog-1",
      amount: "100000",
      purpose: "Penyaluran paket sembako tahap pertama untuk 50 keluarga.",
      bankName: "BSI",
      accountNumber: "7123456789",
      accountHolder: "Yayasan Amanah",
    };

    const [first, second] = await Promise.all([
      requestWithdrawal(ORG_USER, payload, {}, { repo }),
      requestWithdrawal(ORG_USER, payload, {}, { repo }),
    ]);

    const okCount = [first, second].filter((r) => r.ok).length;
    const failCount = [first, second].filter((r) => !r.ok).length;
    expect(okCount).toBe(1);
    expect(failCount).toBe(1);
    expect(available).toBe(50_000);
  });

  it("blocks another organizer from cancelling a withdrawal (IDOR)", async () => {
    const repo: RequestWithdrawalRepository = {
      requestInTx: vi.fn(),
      cancelInTx: async ({ actorId }) => {
        if (actorId !== "org-user-1") {
          return { ok: false, statusCode: 403, message: "Akses ditolak." };
        }
        return { ok: true };
      },
    };

    const res = await cancelWithdrawal(
      { id: "org-user-2", role: Role.ORGANIZER, name: "Lain", email: "lain@test.com" },
      "wd-1",
      {},
      { repo },
    );
    expect(res).toMatchObject({ ok: false, statusCode: 403 });
  });

  it("enforces dual-control when >1 admin exists and writes WITHDRAWAL_OUT once", async () => {
    let status: WithdrawalStatus = WithdrawalStatus.APPROVED;
    const markPaidInTx = vi.fn().mockImplementation(async () => {
      if (status !== WithdrawalStatus.APPROVED) return { applied: false };
      status = WithdrawalStatus.PAID;
      return { applied: true };
    });

    const repo: MarkPaidRepository = {
      findById: async () => ({
        id: "wd-1",
        programId: "prog-1",
        programTitle: "Program Peduli",
        organizerUserId: "org-user-1",
        amount: "200000",
        status,
        reviewedById: ADMIN_1.id,
      }),
      countActiveAdmins: async () => 2,
      markPaidInTx,
    };

    const sameAdminRes = await markWithdrawalPaid(
      ADMIN_1,
      {
        withdrawalId: "wd-1",
        transferReference: "TRF-001",
        paidAt: "2026-12-12T10:00:00Z",
      },
      { enforceDualControl: true },
      { repo },
    );
    expect(sameAdminRes).toMatchObject({ ok: false, statusCode: 409 });

    const secondAdminRes = await markWithdrawalPaid(
      ADMIN_2,
      {
        withdrawalId: "wd-1",
        transferReference: "TRF-001",
        paidAt: "2026-12-12T10:00:00Z",
      },
      { enforceDualControl: true },
      { repo },
    );
    expect(secondAdminRes).toEqual({ ok: true });
    expect(markPaidInTx).toHaveBeenCalledTimes(1);

    const replayRes = await markWithdrawalPaid(
      ADMIN_2,
      {
        withdrawalId: "wd-1",
        transferReference: "TRF-001",
        paidAt: "2026-12-12T10:00:00Z",
      },
      { enforceDualControl: true },
      { repo },
    );
    expect(replayRes).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("prevents concurrent approve and reject from overwriting each other", async () => {
    let status: WithdrawalStatus = WithdrawalStatus.PENDING;

    const repo: ReviewWithdrawalRepository = {
      findById: async () => ({
        id: "wd-race",
        status,
        amount: "100000",
        programTitle: "Program Peduli",
        organizerUserId: "org-user-1",
      }),
      approveInTx: async () => {
        if (status !== WithdrawalStatus.PENDING) return { applied: false };
        status = WithdrawalStatus.APPROVED;
        return { applied: true };
      },
      rejectInTx: async () => {
        if (status !== WithdrawalStatus.PENDING) return { applied: false };
        status = WithdrawalStatus.REJECTED;
        return { applied: true };
      },
    };

    const [approveRes, rejectRes] = await Promise.all([
      approveWithdrawal(ADMIN_1, "wd-race", {}, { repo }),
      rejectWithdrawal(
        ADMIN_2,
        "wd-race",
        "Dokumen pendukung belum lengkap untuk pencairan.",
        {},
        { repo },
      ),
    ]);

    const winners = [approveRes, rejectRes].filter((r) => r.ok);
    const losers = [approveRes, rejectRes].filter((r) => !r.ok);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);
    expect(losers[0]).toMatchObject({ ok: false, statusCode: 409 });
    expect(status).toBe(WithdrawalStatus.APPROVED);
  });

  it("uses FundType.ZAKAT and ZAKAT_IN for ZAKAT-category programs in balance and markWithdrawalPaid", async () => {
    let capturedLedgerArgs: unknown;
    const client: BalanceQueryClient = {
      financialLedger: {
        aggregate: async (args) => {
          capturedLedgerArgs = args;
          return { _sum: { amount: "400000.00" } };
        },
      },
      withdrawal: {
        aggregate: async () => ({ _sum: { amount: "100000.00" } }),
      },
    };

    const balance = await getProgramAvailableBalance(
      client,
      "prog-zakat",
      ProgramCategoryType.ZAKAT,
    );
    expect(balance.availableBalance).toBe("300000");
    expect(capturedLedgerArgs).toMatchObject({
      where: {
        programId: "prog-zakat",
        fundType: FundType.ZAKAT,
        entryType: {
          in: [
            LedgerEntryType.ZAKAT_IN,
            LedgerEntryType.REFUND_OUT,
            LedgerEntryType.ADJUSTMENT,
          ],
        },
      },
    });

    const markPaidInTx = vi.fn().mockResolvedValue({ applied: true });
    const repo: MarkPaidRepository = {
      findById: async () => ({
        id: "wd-zakat",
        programId: "prog-zakat",
        programTitle: "Program Zakat",
        programCategoryType: ProgramCategoryType.ZAKAT,
        organizerUserId: "org-user-1",
        amount: "100000",
        status: WithdrawalStatus.APPROVED,
        reviewedById: ADMIN_1.id,
      }),
      countActiveAdmins: async () => 2,
      markPaidInTx,
    };

    const res = await markWithdrawalPaid(
      ADMIN_2,
      {
        withdrawalId: "wd-zakat",
        transferReference: "TRF-ZKT-1",
        paidAt: "2026-12-14T08:00:00Z",
      },
      { enforceDualControl: true },
      { repo },
    );
    expect(res).toEqual({ ok: true });
    expect(markPaidInTx).toHaveBeenCalledWith(
      expect.objectContaining({
        programCategoryType: ProgramCategoryType.ZAKAT,
      }),
    );
  });
});
