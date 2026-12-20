import "server-only";
import { DonationStatus, FidyahKafaratType, Prisma } from "@prisma/client";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import { calculateFidyahKafarat } from "@/features/zakat/calculators/fidyah";
import {
  getActiveZakatConfig,
  type ActiveZakatConfig,
} from "@/features/zakat/services/get-active-config";
import { prisma } from "@/lib/db/prisma";
import { getUniqueViolationTarget } from "@/lib/db/prisma-errors";
import { toMoneyCents } from "@/lib/utils/money";
import { generateFidyahOrderId } from "@/lib/utils/order-id";
import {
  checkZakatCreateRateLimit,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import { idempotencyKeySchema } from "@/lib/validations/donation";
import { createFidyahTransactionSchema } from "@/lib/validations/fidyah";

export interface ExistingFidyahIdempotencyRef {
  id: string;
  orderId: string;
  userId?: string | null;
  type?: FidyahKafaratType;
  amount: { toString(): string };
}

export interface CreateFidyahRepository {
  getActiveConfig(): Promise<ActiveZakatConfig | null>;
  findByIdempotencyKey(key: string): Promise<ExistingFidyahIdempotencyRef | null>;
  createPending(input: {
    orderId: string;
    idempotencyKey?: string;
    userId: string | null;
    payerName: string;
    payerEmail?: string;
    payerPhone?: string;
    type: FidyahKafaratType;
    amount: number;
    calculationSnapshot: Prisma.InputJsonValue;
    configId: string;
    isAnonymous: boolean;
  }): Promise<{ id: string; orderId: string; amount: { toString(): string } }>;
}

const prismaRepo: CreateFidyahRepository = {
  getActiveConfig: () =>
    getActiveZakatConfig(undefined, { includeLiveGoldPrice: false }),
  findByIdempotencyKey: (key) =>
    prisma.fidyahKafaratTransaction.findUnique({
      where: { idempotencyKey: key },
      select: {
        id: true,
        orderId: true,
        userId: true,
        type: true,
        amount: true,
      },
    }),
  createPending: (input) =>
    prisma.fidyahKafaratTransaction.create({
      data: {
        orderId: input.orderId,
        idempotencyKey: input.idempotencyKey ?? null,
        userId: input.userId,
        payerName: input.payerName,
        payerEmail: input.payerEmail ?? null,
        payerPhone: input.payerPhone ?? null,
        type: input.type,
        amount: input.amount,
        calculationSnapshot: input.calculationSnapshot,
        configId: input.configId,
        status: DonationStatus.PENDING,
        isAnonymous: input.isAnonymous,
      },
      select: { id: true, orderId: true, amount: true },
    }),
};

export interface CreateFidyahContext {
  clientIp: string;
  sessionUserId?: string | null;
  idempotencyKey?: string | null;
}

export type CreateFidyahResult =
  | {
      ok: true;
      fidyahTransactionId: string;
      orderId: string;
      amount: string;
      calculatedAmount: number;
      deduplicated: boolean;
    }
  | {
      ok: false;
      statusCode: 400 | 409 | 422 | 429;
      message: string;
      fieldErrors?: Record<string, string>;
      retryAfterSeconds?: number;
    };

function matchesIdempotency(
  existing: ExistingFidyahIdempotencyRef,
  expected: { userId: string | null; type: FidyahKafaratType; amount: number },
): boolean {
  if (existing.userId !== undefined && existing.userId !== expected.userId) {
    return false;
  }
  if (existing.type !== undefined && existing.type !== expected.type) {
    return false;
  }
  return toMoneyCents(existing.amount) === toMoneyCents(expected.amount);
}

export async function createFidyahTransaction(
  rawInput: unknown,
  context: CreateFidyahContext,
  deps: {
    repo?: CreateFidyahRepository;
    rateLimitStore?: AnyRateLimitStore;
    generateOrderId?: () => string;
  } = {},
): Promise<CreateFidyahResult> {
  const repo = deps.repo ?? prismaRepo;
  const store = deps.rateLimitStore ?? getDefaultRateLimitStore();
  const nextOrderId = deps.generateOrderId ?? generateFidyahOrderId;

  const limit = await checkZakatCreateRateLimit(context.clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      statusCode: 429,
      message: `Terlalu banyak permintaan transaksi. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  const parsed = createFidyahTransactionSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      statusCode: 400,
      message: "Data fidyah/kafarat tidak valid. Periksa kembali isian Anda.",
      fieldErrors,
    };
  }

  let validatedIdempotencyKey: string | undefined;
  if (context.idempotencyKey) {
    const keyResult = idempotencyKeySchema.safeParse(context.idempotencyKey);
    if (!keyResult.success) {
      return {
        ok: false,
        statusCode: 400,
        message: "Idempotency-Key tidak valid.",
      };
    }
    validatedIdempotencyKey = keyResult.data;
  }

  const config = await repo.getActiveConfig();
  if (!config) {
    return {
      ok: false,
      statusCode: 422,
      message: "Konfigurasi tarif fidyah & kafarat belum tersedia.",
    };
  }

  if (
    parsed.data.expectedConfigId &&
    parsed.data.expectedConfigId !== config.id
  ) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Konfigurasi lembaga telah diperbarui. Muat ulang halaman untuk melihat tarif terbaru.",
    };
  }

  const calc = calculateFidyahKafarat(parsed.data.calculation, config);
  if (calc.amount < DONATION_MIN_AMOUNT || calc.amount > DONATION_MAX_AMOUNT) {
    return {
      ok: false,
      statusCode: 400,
      message: `Nominal transaksi harus antara Rp ${DONATION_MIN_AMOUNT.toLocaleString("id-ID")} dan Rp ${DONATION_MAX_AMOUNT.toLocaleString("id-ID")}.`,
    };
  }

  const expectedIdem = {
    userId: context.sessionUserId ?? null,
    type: parsed.data.calculation.type as FidyahKafaratType,
    amount: calc.amount,
  };

  if (validatedIdempotencyKey) {
    const existing = await repo.findByIdempotencyKey(validatedIdempotencyKey);
    if (existing) {
      if (!matchesIdempotency(existing, expectedIdem)) {
        return {
          ok: false,
          statusCode: 409,
          message: "Idempotency-Key sudah digunakan untuk transaksi berbeda.",
        };
      }
      return {
        ok: true,
        fidyahTransactionId: existing.id,
        orderId: existing.orderId,
        amount: existing.amount.toString(),
        calculatedAmount: calc.amount,
        deduplicated: true,
      };
    }
  }

  const snapshot: Prisma.InputJsonValue = {
    type: parsed.data.calculation.type,
    input: parsed.data.calculation as unknown as Prisma.InputJsonValue,
    config: {
      id: config.id,
      effectiveFrom: config.effectiveFrom,
      fidyahAmountPerDay: config.fidyahAmountPerDay,
      kafaratMealUnitAmount: config.kafaratMealUnitAmount,
      sourceNote: config.sourceNote,
    },
    calculatedAmount: calc.amount,
    result: calc as unknown as Prisma.InputJsonValue,
  };

  const maxOrderRetries = 5;
  for (let attempt = 0; attempt < maxOrderRetries; attempt += 1) {
    const orderId = nextOrderId();
    try {
      const created = await repo.createPending({
        orderId,
        idempotencyKey: validatedIdempotencyKey,
        userId: context.sessionUserId ?? null,
        payerName: parsed.data.payerName,
        payerEmail: parsed.data.payerEmail,
        payerPhone: parsed.data.payerPhone,
        type: parsed.data.calculation.type as FidyahKafaratType,
        amount: calc.amount,
        calculationSnapshot: snapshot,
        configId: config.id,
        isAnonymous: parsed.data.isAnonymous,
      });

      return {
        ok: true,
        fidyahTransactionId: created.id,
        orderId: created.orderId,
        amount: created.amount.toString(),
        calculatedAmount: calc.amount,
        deduplicated: false,
      };
    } catch (error) {
      const targets = getUniqueViolationTarget(error);
      if (validatedIdempotencyKey && targets.includes("idempotency_key")) {
        const existing = await repo.findByIdempotencyKey(
          validatedIdempotencyKey,
        );
        if (existing) {
          if (!matchesIdempotency(existing, expectedIdem)) {
            return {
              ok: false,
              statusCode: 409,
              message: "Idempotency-Key sudah digunakan untuk transaksi berbeda.",
            };
          }
          return {
            ok: true,
            fidyahTransactionId: existing.id,
            orderId: existing.orderId,
            amount: existing.amount.toString(),
            calculatedAmount: calc.amount,
            deduplicated: true,
          };
        }
      }
      if (targets.includes("order_id") && attempt < maxOrderRetries - 1) {
        continue;
      }
      throw error;
    }
  }

  return {
    ok: false,
    statusCode: 409,
    message: "Gagal membuat nomor transaksi unik. Silakan coba kembali.",
  };
}
