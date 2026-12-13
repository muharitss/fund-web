import "server-only";
import { timingSafeEqual } from "node:crypto";
import { DonationStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { createLogger } from "@/lib/logger";
import {
  reconcileTransaction,
  type ReconcileDeps,
  type ReconcileResult,
} from "@/features/payments/services/reconcile";

const jobLogger = createLogger("payments/reconcile-job");

export interface PendingReconcileRepository {
  findStalePendingOrderIds(cutoff: Date, limit: number): Promise<string[]>;
}

const prismaPendingRepo: PendingReconcileRepository = {
  async findStalePendingOrderIds(cutoff, limit) {
    const [donations, zakatTransactions] = await Promise.all([
      prisma.donation.findMany({
        where: {
          status: DonationStatus.PENDING,
          createdAt: { lte: cutoff },
        },
        orderBy: { createdAt: "asc" },
        take: limit,
        select: { orderId: true, createdAt: true },
      }),
      prisma.zakatTransaction.findMany({
        where: {
          status: DonationStatus.PENDING,
          createdAt: { lte: cutoff },
        },
        orderBy: { createdAt: "asc" },
        take: limit,
        select: { orderId: true, createdAt: true },
      }),
    ]);

    return [...donations, ...zakatTransactions]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, limit)
      .map((item) => item.orderId);
  },
};

export interface ReconcilePendingOptions {
  olderThanMinutes?: number;
  limit?: number;
}

export interface ReconcilePendingDeps extends ReconcileDeps {
  pendingRepo?: PendingReconcileRepository;
  reconcileFn?: (
    orderId: string,
    ip?: string | null,
    deps?: ReconcileDeps,
  ) => Promise<ReconcileResult>;
}

export interface ReconcilePendingSummary {
  checked: number;
  updated: number;
  unchanged: number;
  errors: number;
  orderIds: string[];
}

export async function reconcilePendingTransactions(
  options: ReconcilePendingOptions = {},
  deps: ReconcilePendingDeps = {},
): Promise<ReconcilePendingSummary> {
  const olderThanMinutes = Math.max(1, options.olderThanMinutes ?? 15);
  const limit = Math.min(Math.max(1, options.limit ?? 50), 200);
  const now = (deps.now ?? (() => new Date()))();
  const cutoff = new Date(now.getTime() - olderThanMinutes * 60_000);

  const pendingRepo = deps.pendingRepo ?? prismaPendingRepo;
  const runReconcile = deps.reconcileFn ?? reconcileTransaction;

  const orderIds = await pendingRepo.findStalePendingOrderIds(cutoff, limit);
  const summary: ReconcilePendingSummary = {
    checked: orderIds.length,
    updated: 0,
    unchanged: 0,
    errors: 0,
    orderIds,
  };

  for (const orderId of orderIds) {
    try {
      const result = await runReconcile(orderId, "cron-reconcile", deps);
      if (!result.ok) {
        summary.errors += 1;
        jobLogger.warn("Rekonsiliasi order gagal", {
          orderId,
          meta: { statusCode: result.statusCode },
        });
        continue;
      }

      if (result.status !== DonationStatus.PENDING) {
        summary.updated += 1;
      } else {
        summary.unchanged += 1;
      }
    } catch (error) {
      summary.errors += 1;
      jobLogger.error("Exception saat rekonsiliasi order pending", {
        orderId,
        meta: { error },
      });
    }
  }

  jobLogger.info("Job rekonsiliasi pending selesai", {
    meta: {
      checked: summary.checked,
      updated: summary.updated,
      unchanged: summary.unchanged,
      errors: summary.errors,
    },
  });

  return summary;
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function extractBearerToken(request: Request): string {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) {
    return "";
  }
  return header.slice(7).trim();
}

export interface CronReconcileDeps {
  cronSecret?: string;
  runJob?: () => Promise<ReconcilePendingSummary>;
}

export async function handleCronReconcileRequest(
  request: Request,
  deps: CronReconcileDeps = {},
): Promise<NextResponse> {
  const expectedSecret =
    deps.cronSecret !== undefined
      ? deps.cronSecret
      : (process.env.CRON_SECRET?.trim() ?? "");

  if (!expectedSecret) {
    return NextResponse.json(
      { error: "Cron secret belum dikonfigurasi." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const provided = extractBearerToken(request);
  if (!provided || !constantTimeEquals(provided, expectedSecret)) {
    return NextResponse.json(
      { error: "Tidak diizinkan." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const summary = await (deps.runJob ?? (() => reconcilePendingTransactions()))();
    return NextResponse.json(
      { ok: true, summary },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal menjalankan job rekonsiliasi." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
