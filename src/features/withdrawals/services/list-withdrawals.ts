import "server-only";
import {
  FundType,
  LedgerEntryType,
  Prisma,
  ProgramCategoryType,
  ProgramStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";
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

  const donationIds: string[] = [];
  const zakatIds: string[] = [];
  const allIds: string[] = [];
  for (const program of programs) {
    allIds.push(program.id);
    if (program.category.type === ProgramCategoryType.ZAKAT) {
      zakatIds.push(program.id);
    } else {
      donationIds.push(program.id);
    }
  }

  const [donationLedgers, zakatLedgers, withdrawalSums] = await Promise.all([
    donationIds.length > 0
      ? prisma.financialLedger.groupBy({
          by: ["programId"],
          where: {
            programId: { in: donationIds },
            fundType: FundType.DONATION,
            entryType: {
              in: [
                LedgerEntryType.DONATION_IN,
                LedgerEntryType.REFUND_OUT,
                LedgerEntryType.ADJUSTMENT,
              ],
            },
          },
          _sum: { amount: true },
        })
      : Promise.resolve([]),
    zakatIds.length > 0
      ? prisma.financialLedger.groupBy({
          by: ["programId"],
          where: {
            programId: { in: zakatIds },
            fundType: FundType.ZAKAT,
            entryType: {
              in: [
                LedgerEntryType.ZAKAT_IN,
                LedgerEntryType.REFUND_OUT,
                LedgerEntryType.ADJUSTMENT,
              ],
            },
          },
          _sum: { amount: true },
        })
      : Promise.resolve([]),
    allIds.length > 0
      ? prisma.withdrawal.groupBy({
          by: ["programId"],
          where: {
            programId: { in: allIds },
            status: {
              in: [
                WithdrawalStatus.PENDING,
                WithdrawalStatus.APPROVED,
                WithdrawalStatus.PAID,
              ],
            },
          },
          _sum: { amount: true },
        })
      : Promise.resolve([]),
  ]);

  const netLedgerByProgram = new Map<string, bigint>();
  for (const row of [...donationLedgers, ...zakatLedgers]) {
    if (!row.programId) continue;
    netLedgerByProgram.set(
      row.programId,
      toMoneyCents(row._sum.amount?.toString() ?? "0"),
    );
  }

  const reservedByProgram = new Map<string, bigint>();
  for (const row of withdrawalSums) {
    reservedByProgram.set(
      row.programId,
      toMoneyCents(row._sum.amount?.toString() ?? "0"),
    );
  }

  const programsWithBalance = programs.map((program) => {
    const netCents = netLedgerByProgram.get(program.id) ?? 0n;
    const reservedCents = reservedByProgram.get(program.id) ?? 0n;
    const availableCents = netCents > reservedCents ? netCents - reservedCents : 0n;
    return {
      ...program,
      availableBalance: formatMoneyCents(availableCents),
      netDonationLedger: formatMoneyCents(netCents),
      reservedWithdrawals: formatMoneyCents(reservedCents),
    };
  });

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
