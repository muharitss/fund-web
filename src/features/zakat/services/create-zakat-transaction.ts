import "server-only";
import { DonationStatus, Prisma, ZakatType } from "@prisma/client";
import { DONATION_MAX_AMOUNT } from "@/config/donation";
import { calculateZakat } from "@/features/zakat/calculators";
import {
  getActiveZakatConfig,
  type ActiveZakatConfig,
} from "@/features/zakat/services/get-active-config";
import { prisma } from "@/lib/db/prisma";
import { getUniqueViolationTarget } from "@/lib/db/prisma-errors";
import { toMoneyCents } from "@/lib/utils/money";
import { generateZakatOrderId } from "@/lib/utils/order-id";
import {
  checkZakatCreateRateLimit,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import { idempotencyKeySchema } from "@/lib/validations/donation";
import { createZakatTransactionSchema } from "@/lib/validations/zakat";

export interface ExistingZakatIdempotencyRef {
  id: string;
  orderId: string;
  userId?: string | null;
  zakatType?: ZakatType;
  amount: { toString(): string };
  calculationSnapshot: unknown;
}

export interface CreateZakatRepository {
  getActiveConfig(): Promise<ActiveZakatConfig | null>;
  findByIdempotencyKey(key: string): Promise<ExistingZakatIdempotencyRef | null>;
  createPendingZakat(input: {
    orderId: string;
    idempotencyKey?: string;
    userId: string | null;
    muzakkiName: string;
    muzakkiEmail?: string;
    muzakkiPhone?: string;
    zakatType: ZakatType;
    amount: number;
    calculationSnapshot: Prisma.InputJsonValue;
    configId: string;
    isAnonymous: boolean;
  }): Promise<{ id: string; orderId: string; amount: { toString(): string } }>;
}

const prismaRepo: CreateZakatRepository = {
  getActiveConfig: () => getActiveZakatConfig(),
  findByIdempotencyKey: (key) =>
    prisma.zakatTransaction.findUnique({
      where: { idempotencyKey: key },
      select: {
        id: true,
        orderId: true,
        userId: true,
        zakatType: true,
        amount: true,
        calculationSnapshot: true,
      },
    }),
  createPendingZakat: (input) =>
    prisma.zakatTransaction.create({
      data: {
        orderId: input.orderId,
        idempotencyKey: input.idempotencyKey ?? null,
        userId: input.userId,
        muzakkiName: input.muzakkiName,
        muzakkiEmail: input.muzakkiEmail ?? null,
        muzakkiPhone: input.muzakkiPhone ?? null,
        zakatType: input.zakatType,
        amount: input.amount,
        calculationSnapshot: input.calculationSnapshot,
        configId: input.configId,
        status: DonationStatus.PENDING,
        isAnonymous: input.isAnonymous,
      },
      select: { id: true, orderId: true, amount: true },
    }),
};

function extractCalculatedAmount(snapshot: unknown, fallback: number): number {
  if (
    typeof snapshot === "object" &&
    snapshot !== null &&
    "calculatedAmount" in snapshot &&
    typeof (snapshot as { calculatedAmount?: unknown }).calculatedAmount ===
      "number"
  ) {
    return (snapshot as { calculatedAmount: number }).calculatedAmount;
  }
  return fallback;
}

export interface CreateZakatContext {
  clientIp: string;
  sessionUserId?: string | null;
  idempotencyKey?: string | null;
}

export interface CreateZakatDeps {
  repo?: CreateZakatRepository;
  rateLimitStore?: AnyRateLimitStore;
  generateOrderId?: () => string;
}

export type CreateZakatResult =
  | {
      ok: true;
      zakatTransactionId: string;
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

function matchesZakatIdempotency(
  existing: ExistingZakatIdempotencyRef,
  expected: { userId: string | null; zakatType: ZakatType; amount: number },
): boolean {
  if (existing.userId !== undefined && existing.userId !== expected.userId) {
    return false;
  }
  if (
    existing.zakatType !== undefined &&
    existing.zakatType !== expected.zakatType
  ) {
    return false;
  }
  return toMoneyCents(existing.amount) === toMoneyCents(expected.amount);
}

export async function createZakatTransaction(
  rawInput: unknown,
  context: CreateZakatContext,
  deps: CreateZakatDeps = {},
): Promise<CreateZakatResult> {
  const repo = deps.repo ?? prismaRepo;
  const store = deps.rateLimitStore ?? getDefaultRateLimitStore();
  const nextOrderId = deps.generateOrderId ?? generateZakatOrderId;

  const limit = await checkZakatCreateRateLimit(context.clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      statusCode: 429,
      message: `Terlalu banyak permintaan transaksi zakat. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  const parsed = createZakatTransactionSchema.safeParse(rawInput);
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
      message: "Data transaksi zakat tidak valid. Periksa kembali isian Anda.",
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
      message: "Konfigurasi nisab zakat belum tersedia.",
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
        "Konfigurasi nisab zakat telah diperbarui. Muat ulang halaman untuk melihat hasil perhitungan terbaru.",
    };
  }

  const calculationResult = calculateZakat(parsed.data.calculation, config);
  if (!calculationResult.isObligatory || calculationResult.zakatAmount <= 0) {
    return {
      ok: false,
      statusCode: 422,
      message: calculationResult.explanation,
    };
  }

  const calculatedAmount = calculationResult.zakatAmount;
  if (
    parsed.data.expectedCalculatedAmount !== undefined &&
    parsed.data.expectedCalculatedAmount !== calculatedAmount
  ) {
    return {
      ok: false,
      statusCode: 409,
      message:
        "Harga emas atau konfigurasi nisab telah diperbarui. Muat ulang halaman untuk melihat hasil perhitungan terbaru.",
    };
  }
  const finalAmount = parsed.data.customAmount ?? calculatedAmount;

  if (finalAmount < calculatedAmount) {
    return {
      ok: false,
      statusCode: 400,
      message: `Nominal bayar tidak boleh lebih kecil dari hasil perhitungan zakat (Rp ${calculatedAmount.toLocaleString("id-ID")}).`,
      fieldErrors: {
        customAmount: "Nominal bayar lebih kecil dari hasil hitung zakat",
      },
    };
  }

  if (finalAmount > DONATION_MAX_AMOUNT) {
    return {
      ok: false,
      statusCode: 400,
      message: `Nominal maksimal transaksi adalah Rp ${DONATION_MAX_AMOUNT.toLocaleString("id-ID")}.`,
      fieldErrors: {
        customAmount: "Nominal melebihi batas maksimal transaksi",
      },
    };
  }

  const expectedIdem = {
    userId: context.sessionUserId ?? null,
    zakatType: parsed.data.calculation.zakatType as ZakatType,
    amount: finalAmount,
  };

  if (validatedIdempotencyKey) {
    const existing = await repo.findByIdempotencyKey(validatedIdempotencyKey);
    if (existing) {
      if (!matchesZakatIdempotency(existing, expectedIdem)) {
        return {
          ok: false,
          statusCode: 409,
          message: "Idempotency-Key sudah digunakan untuk transaksi berbeda.",
        };
      }
      return {
        ok: true,
        zakatTransactionId: existing.id,
        orderId: existing.orderId,
        amount: existing.amount.toString(),
        calculatedAmount: extractCalculatedAmount(
          existing.calculationSnapshot,
          Math.round(Number(existing.amount.toString())),
        ),
        deduplicated: true,
      };
    }
  }

  const snapshot: Prisma.InputJsonValue = {
    zakatType: parsed.data.calculation.zakatType,
    input: parsed.data.calculation as unknown as Prisma.InputJsonValue,
    config: {
      id: config.id,
      effectiveFrom: config.effectiveFrom,
      goldPricePerGram: config.goldPricePerGram,
      silverPricePerGram: config.silverPricePerGram,
      nisabGoldGrams: config.nisabGoldGrams,
      nisabSilverGrams: config.nisabSilverGrams,
      nisabIncomeMonthly: config.nisabIncomeMonthly,
      nisabMaal: config.nisabMaal,
      nisabAgricultureKg: config.nisabAgricultureKg,
      agricultureCommodityPricePerKg: config.agricultureCommodityPricePerKg,
      rateIncome: config.rateIncome,
      rateMaal: config.rateMaal,
      rateAgricultureRain: config.rateAgricultureRain,
      rateAgricultureIrrigated: config.rateAgricultureIrrigated,
      fitrahAmountPerPerson: config.fitrahAmountPerPerson,
      fitrahRiceKgPerPerson: config.fitrahRiceKgPerPerson,
      hijriYear: config.hijriYear,
      sourceNote: config.sourceNote,
      goldPriceSource: config.goldPriceSource ?? "CONFIG",
      liveGoldPrice: config.liveGoldPrice
        ? { ...config.liveGoldPrice }
        : null,
    },
    calculatedAmount,
    finalAmount,
    result: calculationResult as unknown as Prisma.InputJsonValue,
  };

  const maxOrderRetries = 5;
  for (let attempt = 0; attempt < maxOrderRetries; attempt += 1) {
    const orderId = nextOrderId();
    try {
      const created = await repo.createPendingZakat({
        orderId,
        idempotencyKey: validatedIdempotencyKey,
        // userId selalu berasal dari session server, bukan input client.
        userId: context.sessionUserId ?? null,
        muzakkiName: parsed.data.muzakkiName,
        muzakkiEmail: parsed.data.muzakkiEmail,
        muzakkiPhone: parsed.data.muzakkiPhone,
        zakatType: parsed.data.calculation.zakatType as ZakatType,
        amount: finalAmount,
        calculationSnapshot: snapshot,
        configId: config.id,
        isAnonymous: parsed.data.isAnonymous,
      });

      return {
        ok: true,
        zakatTransactionId: created.id,
        orderId: created.orderId,
        amount: created.amount.toString(),
        calculatedAmount,
        deduplicated: false,
      };
    } catch (error) {
      const targets = getUniqueViolationTarget(error);
      if (validatedIdempotencyKey && targets.includes("idempotency_key")) {
        const existing = await repo.findByIdempotencyKey(
          validatedIdempotencyKey,
        );
        if (existing) {
          if (!matchesZakatIdempotency(existing, expectedIdem)) {
            return {
              ok: false,
              statusCode: 409,
              message: "Idempotency-Key sudah digunakan untuk transaksi berbeda.",
            };
          }
          return {
            ok: true,
            zakatTransactionId: existing.id,
            orderId: existing.orderId,
            amount: existing.amount.toString(),
            calculatedAmount: extractCalculatedAmount(
              existing.calculationSnapshot,
              Math.round(Number(existing.amount.toString())),
            ),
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

  throw new Error("Gagal membuat order ID zakat unik setelah beberapa percobaan");
}
