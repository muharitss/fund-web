import "server-only";
import {
  DistributionReportStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface PublicDistributionReportItem {
  id: string;
  title: string;
  summary: string;
  periodStart: Date;
  periodEnd: Date;
  totalDistributed: string;
  publishedAt: Date | null;
  revisionNote: string | null;
  isDemo: boolean;
}

export interface PublicProgramDistributionSummary {
  collectedAmount: string;
  disbursedAmount: string;
  distributedAmount: string;
  reports: PublicDistributionReportItem[];
}

export async function getPublicProgramDistributionSummary(
  programId: string,
  collectedAmount: string,
): Promise<PublicProgramDistributionSummary> {
  const [paidWithdrawals, distributions, reports] = await Promise.all([
    prisma.withdrawal.aggregate({
      where: { programId, status: WithdrawalStatus.PAID },
      _sum: { amount: true },
    }),
    prisma.distribution.aggregate({
      where: { programId },
      _sum: { amount: true },
    }),
    prisma.distributionReport.findMany({
      where: {
        programId,
        status: DistributionReportStatus.PUBLISHED,
      },
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        title: true,
        summary: true,
        periodStart: true,
        periodEnd: true,
        totalDistributed: true,
        publishedAt: true,
        revisionNote: true,
        isDemo: true,
      },
    }),
  ]);

  return {
    collectedAmount,
    disbursedAmount: paidWithdrawals._sum.amount?.toString() ?? "0",
    distributedAmount: distributions._sum.amount?.toString() ?? "0",
    reports: reports.map((r) => ({
      ...r,
      totalDistributed: r.totalDistributed.toString(),
    })),
  };
}

export async function getAdminDistributionsOverview(programId?: string) {
  const [programs, paidWithdrawals, distributions, reports] = await Promise.all([
    prisma.program.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
    prisma.withdrawal.findMany({
      where: {
        status: WithdrawalStatus.PAID,
        ...(programId ? { programId } : {}),
      },
      orderBy: { paidAt: "desc" },
      select: {
        id: true,
        programId: true,
        amount: true,
        transferReference: true,
        paidAt: true,
        program: { select: { title: true } },
      },
    }),
    prisma.distribution.findMany({
      where: programId ? { programId } : undefined,
      orderBy: { distributedAt: "desc" },
      select: {
        id: true,
        programId: true,
        amount: true,
        distributedAt: true,
        recipientDescription: true,
        description: true,
        isDemo: true,
        program: { select: { title: true } },
      },
    }),
    prisma.distributionReport.findMany({
      where: programId ? { programId } : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        programId: true,
        title: true,
        periodStart: true,
        periodEnd: true,
        totalDistributed: true,
        status: true,
        publishedAt: true,
        revisionOfId: true,
        isDemo: true,
        program: { select: { title: true } },
      },
    }),
  ]);

  return {
    programs,
    paidWithdrawals: paidWithdrawals.map((w) => ({
      ...w,
      amount: w.amount.toString(),
    })),
    distributions: distributions.map((d) => ({
      ...d,
      amount: d.amount.toString(),
    })),
    reports: reports.map((r) => ({
      ...r,
      totalDistributed: r.totalDistributed.toString(),
    })),
  };
}

export async function getAdminDistributionReportDetail(reportId: string) {
  const report = await prisma.distributionReport.findUnique({
    where: { id: reportId },
    include: {
      program: { select: { id: true, title: true, slug: true } },
      revisionOf: { select: { id: true, title: true } },
      items: {
        include: {
          distribution: true,
        },
      },
    },
  });

  if (!report) return null;

  const programDistributions = await prisma.distribution.findMany({
    where: { programId: report.programId },
    orderBy: { distributedAt: "desc" },
    select: {
      id: true,
      programId: true,
      amount: true,
      distributedAt: true,
      recipientDescription: true,
    },
  });

  return {
    ...report,
    totalDistributed: report.totalDistributed.toString(),
    items: report.items.map((i) => ({
      ...i.distribution,
      amount: i.distribution.amount.toString(),
    })),
    programDistributions: programDistributions.map((d) => ({
      ...d,
      amount: d.amount.toString(),
    })),
  };
}
