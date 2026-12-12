import "server-only";
import type { DonationStatus, ZakatType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface ZakatSnapshotSummary {
  calculatedAmount: number | null;
  finalAmount: number | null;
  explanation: string | null;
  sourceNote: string | null;
}

export interface UserZakatDetail {
  id: string;
  orderId: string;
  zakatType: ZakatType;
  amount: string;
  status: DonationStatus;
  muzakkiName: string;
  isAnonymous: boolean;
  createdAt: Date;
  paidAt: Date | null;
  paymentType: string | null;
  summary: ZakatSnapshotSummary;
}

export interface UserZakatRawRecord {
  id: string;
  orderId: string;
  zakatType: ZakatType;
  amount: { toString(): string };
  status: DonationStatus;
  muzakkiName: string;
  isAnonymous: boolean;
  calculationSnapshot: unknown;
  createdAt: Date;
  paidAt: Date | null;
  payment: { paymentType: string | null } | null;
}

export interface GetUserZakatRepository {
  findByIdForUser(
    id: string,
    userId: string,
  ): Promise<UserZakatRawRecord | null>;
}

const prismaRepo: GetUserZakatRepository = {
  findByIdForUser: (id, userId) =>
    prisma.zakatTransaction.findFirst({
      where: { id, userId },
      select: {
        id: true,
        orderId: true,
        zakatType: true,
        amount: true,
        status: true,
        muzakkiName: true,
        isAnonymous: true,
        calculationSnapshot: true,
        createdAt: true,
        paidAt: true,
        payment: { select: { paymentType: true } },
      },
    }),
};

function extractSnapshotSummary(snapshot: unknown): ZakatSnapshotSummary {
  if (typeof snapshot !== "object" || snapshot === null) {
    return {
      calculatedAmount: null,
      finalAmount: null,
      explanation: null,
      sourceNote: null,
    };
  }

  const obj = snapshot as Record<string, unknown>;
  const result =
    typeof obj.result === "object" && obj.result !== null
      ? (obj.result as Record<string, unknown>)
      : null;
  const config =
    typeof obj.config === "object" && obj.config !== null
      ? (obj.config as Record<string, unknown>)
      : null;

  return {
    calculatedAmount:
      typeof obj.calculatedAmount === "number" ? obj.calculatedAmount : null,
    finalAmount: typeof obj.finalAmount === "number" ? obj.finalAmount : null,
    explanation:
      typeof result?.explanation === "string" ? result.explanation : null,
    sourceNote:
      typeof config?.sourceNote === "string" ? config.sourceNote : null,
  };
}

export async function getUserZakat(
  userId: string,
  id: string,
  repo: GetUserZakatRepository = prismaRepo,
): Promise<UserZakatDetail | null> {
  const row = await repo.findByIdForUser(id, userId);
  if (!row) return null;

  return {
    id: row.id,
    orderId: row.orderId,
    zakatType: row.zakatType,
    amount: row.amount.toString(),
    status: row.status,
    muzakkiName: row.muzakkiName,
    isAnonymous: row.isAnonymous,
    createdAt: row.createdAt,
    paidAt: row.paidAt,
    paymentType: row.payment?.paymentType ?? null,
    summary: extractSnapshotSummary(row.calculationSnapshot),
  };
}
