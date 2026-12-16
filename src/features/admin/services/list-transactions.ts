import "server-only";
import {
  DonationStatus,
  FidyahKafaratType,
  Prisma,
  ZakatType,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface DonationFilterParams {
  q?: string;
  status?: DonationStatus;
  programId?: string;
  donorType?: "guest" | "user";
  anonymous?: "yes" | "no";
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface ZakatFilterParams {
  q?: string;
  status?: DonationStatus;
  zakatType?: ZakatType;
  donorType?: "guest" | "user";
  anonymous?: "yes" | "no";
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

function buildDateRange(dateFrom?: string, dateTo?: string): Prisma.DateTimeFilter | undefined {
  const filter: Prisma.DateTimeFilter = {};
  if (dateFrom) {
    const start = new Date(`${dateFrom}T00:00:00+07:00`);
    if (!Number.isNaN(start.getTime())) filter.gte = start;
  }
  if (dateTo) {
    const end = new Date(`${dateTo}T23:59:59.999+07:00`);
    if (!Number.isNaN(end.getTime())) filter.lte = end;
  }
  return Object.keys(filter).length > 0 ? filter : undefined;
}

export function buildDonationWhere(params: DonationFilterParams): Prisma.DonationWhereInput {
  const where: Prisma.DonationWhereInput = {};
  if (params.status) where.status = params.status;
  if (params.programId) where.programId = params.programId;
  if (params.donorType === "guest") where.userId = null;
  if (params.donorType === "user") where.userId = { not: null };
  if (params.anonymous === "yes") where.isAnonymous = true;
  if (params.anonymous === "no") where.isAnonymous = false;
  const createdAt = buildDateRange(params.dateFrom, params.dateTo);
  if (createdAt) where.createdAt = createdAt;
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { orderId: { contains: q, mode: "insensitive" } },
      { donorName: { contains: q, mode: "insensitive" } },
    ];
  }
  return where;
}

export async function listAdminDonations(params: DonationFilterParams) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const where = buildDonationWhere(params);

  const [total, items, programs] = await Promise.all([
    prisma.donation.count({ where }),
    prisma.donation.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        orderId: true,
        donorName: true,
        isAnonymous: true,
        userId: true,
        amount: true,
        status: true,
        paidAt: true,
        createdAt: true,
        program: { select: { id: true, title: true } },
        payment: { select: { paymentType: true } },
      },
    }),
    prisma.program.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
  ]);

  return {
    items: items.map((item) => ({
      ...item,
      amount: item.amount.toString(),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    programs,
  };
}

export async function getAdminDonationDetail(id: string) {
  const donation = await prisma.donation.findUnique({
    where: { id },
    include: {
      program: { select: { id: true, title: true, slug: true } },
      user: { select: { id: true, name: true, email: true } },
      payment: true,
      fundraiserAttribution: {
        include: {
          referral: {
            include: {
              fundraiser: { select: { id: true, displayName: true, referralCode: true } },
            },
          },
        },
      },
    },
  });
  if (!donation) return null;

  const [webhooks, ledgerEntries, auditLogs] = await Promise.all([
    prisma.paymentWebhookEvent.findMany({
      where: { orderId: donation.orderId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.financialLedger.findMany({
      where: {
        referenceType: { in: ["DONATION", "Donation"] },
        referenceId: donation.id,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { entityType: "Donation", entityId: donation.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return {
    ...donation,
    amount: donation.amount.toString(),
    payment: donation.payment
      ? {
          ...donation.payment,
          grossAmount: donation.payment.grossAmount.toString(),
        }
      : null,
    webhooks,
    ledgerEntries: ledgerEntries.map((entry) => ({
      ...entry,
      amount: entry.amount.toString(),
    })),
    auditLogs,
  };
}

export function buildZakatWhere(params: ZakatFilterParams): Prisma.ZakatTransactionWhereInput {
  const where: Prisma.ZakatTransactionWhereInput = {};
  if (params.status) where.status = params.status;
  if (params.zakatType) where.zakatType = params.zakatType;
  if (params.donorType === "guest") where.userId = null;
  if (params.donorType === "user") where.userId = { not: null };
  if (params.anonymous === "yes") where.isAnonymous = true;
  if (params.anonymous === "no") where.isAnonymous = false;
  const createdAt = buildDateRange(params.dateFrom, params.dateTo);
  if (createdAt) where.createdAt = createdAt;
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { orderId: { contains: q, mode: "insensitive" } },
      { muzakkiName: { contains: q, mode: "insensitive" } },
    ];
  }
  return where;
}

export async function listAdminZakatTransactions(params: ZakatFilterParams) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const where = buildZakatWhere(params);

  const [total, items] = await Promise.all([
    prisma.zakatTransaction.count({ where }),
    prisma.zakatTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        orderId: true,
        muzakkiName: true,
        isAnonymous: true,
        userId: true,
        zakatType: true,
        amount: true,
        status: true,
        paidAt: true,
        createdAt: true,
        payment: { select: { paymentType: true } },
      },
    }),
  ]);

  return {
    items: items.map((item) => ({
      ...item,
      amount: item.amount.toString(),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getAdminZakatDetail(id: string) {
  const zakat = await prisma.zakatTransaction.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      config: { select: { id: true, sourceNote: true, hijriYear: true } },
      payment: true,
    },
  });
  if (!zakat) return null;

  const [webhooks, ledgerEntries, auditLogs] = await Promise.all([
    prisma.paymentWebhookEvent.findMany({
      where: { orderId: zakat.orderId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.financialLedger.findMany({
      where: {
        referenceType: { in: ["ZAKAT", "ZakatTransaction"] },
        referenceId: zakat.id,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { entityType: "ZakatTransaction", entityId: zakat.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return {
    ...zakat,
    amount: zakat.amount.toString(),
    payment: zakat.payment
      ? {
          ...zakat.payment,
          grossAmount: zakat.payment.grossAmount.toString(),
        }
      : null,
    webhooks,
    ledgerEntries: ledgerEntries.map((entry) => ({
      ...entry,
      amount: entry.amount.toString(),
    })),
    auditLogs,
  };
}

export async function listAdminFidyahTransactions(params: {
  q?: string;
  status?: DonationStatus;
  type?: FidyahKafaratType;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const where: Prisma.FidyahKafaratTransactionWhereInput = {};
  if (params.status) where.status = params.status;
  if (params.type) where.type = params.type;
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { orderId: { contains: q, mode: "insensitive" } },
      { payerName: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, items] = await Promise.all([
    prisma.fidyahKafaratTransaction.count({ where }),
    prisma.fidyahKafaratTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        orderId: true,
        payerName: true,
        isAnonymous: true,
        userId: true,
        type: true,
        amount: true,
        status: true,
        paidAt: true,
        createdAt: true,
        payment: { select: { paymentType: true } },
      },
    }),
  ]);

  return {
    items: items.map((item) => ({ ...item, amount: item.amount.toString() })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
