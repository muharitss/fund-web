import "server-only";
import { Prisma, ProgramStatus, WithdrawalStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { maskAccountNumber } from "../withdrawal-status";
import { getProgramAvailableBalance } from "./get-available-balance";

export async function listOrganizerWithdrawalsData(organizerId: string) {
  const [programs, withdrawals] = await Promise.all([
    prisma.program.findMany({
      where: {
        organizerId,
        status: { in: [ProgramStatus.ACTIVE, ProgramStatus.COMPLETED] },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        status: true,
        category: { select: { type: true } },
      },
    }),
    prisma.withdrawal.findMany({
      where: { organizerId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        programId: true,
        amount: true,
        purpose: true,
        bankName: true,
        accountNumber: true,
        accountHolder: true,
        status: true,
        rejectionReason: true,
        transferReference: true,
        proofStorageKey: true,
        paidAt: true,
        createdAt: true,
        program: { select: { title: true } },
      },
    }),
  ]);

  const programsWithBalance = await Promise.all(
    programs.map(async (program) => {
      const balance = await getProgramAvailableBalance(
        prisma,
        program.id,
        program.category.type,
      );
      return {
        ...program,
        availableBalance: balance.availableBalance,
        netDonationLedger: balance.netDonationLedger,
        reservedWithdrawals: balance.reservedWithdrawals,
      };
    }),
  );

  return {
    programs: programsWithBalance,
    withdrawals: withdrawals.map((w) => ({
      ...w,
      amount: w.amount.toString(),
      maskedAccountNumber: maskAccountNumber(w.accountNumber),
      hasProof: Boolean(w.proofStorageKey),
    })),
  };
}

export async function listAdminWithdrawals(params: {
  q?: string;
  status?: WithdrawalStatus;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const where: Prisma.WithdrawalWhereInput = {};
  if (params.status) where.status = params.status;
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { program: { title: { contains: q, mode: "insensitive" } } },
      { organizer: { name: { contains: q, mode: "insensitive" } } },
      { transferReference: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, items] = await Promise.all([
    prisma.withdrawal.count({ where }),
    prisma.withdrawal.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        amount: true,
        bankName: true,
        accountNumber: true,
        status: true,
        proofStorageKey: true,
        createdAt: true,
        paidAt: true,
        program: { select: { id: true, title: true } },
        organizer: { select: { id: true, name: true } },
      },
    }),
  ]);

  return {
    items: items.map((w) => ({
      ...w,
      amount: w.amount.toString(),
      maskedAccountNumber: maskAccountNumber(w.accountNumber),
      hasProof: Boolean(w.proofStorageKey),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getAdminWithdrawalDetail(withdrawalId: string) {
  const row = await prisma.withdrawal.findUnique({
    where: { id: withdrawalId },
    include: {
      program: {
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          category: { select: { type: true } },
        },
      },
      organizer: {
        select: {
          id: true,
          name: true,
          phone: true,
          user: { select: { name: true, email: true } },
        },
      },
      reviewedBy: { select: { id: true, name: true, email: true } },
      paidBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!row) return null;

  const [balance, ledgerEntries, auditLogs] = await Promise.all([
    getProgramAvailableBalance(
      prisma,
      row.programId,
      row.program.category.type,
    ),
    prisma.financialLedger.findMany({
      where: {
        referenceType: { in: ["WITHDRAWAL", "Withdrawal"] },
        referenceId: row.id,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { entityType: "Withdrawal", entityId: row.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return {
    ...row,
    amount: row.amount.toString(),
    balance,
    ledgerEntries: ledgerEntries.map((e) => ({
      ...e,
      amount: e.amount.toString(),
    })),
    auditLogs,
  };
}
