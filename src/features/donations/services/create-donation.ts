import "server-only";
import {
  DonationStatus,
  PrayerStatus,
  Prisma,
  ProgramCategoryType,
  ProgramStatus,
} from "@prisma/client";
import { isActiveVerifiedOrganizer } from "@/features/organizers/services/organizer-profile";
import { canDonateToProgram } from "@/features/programs/utils/program-metrics";
import { prisma } from "@/lib/db/prisma";
import { getUniqueViolationTarget } from "@/lib/db/prisma-errors";
import { formatMoneyCents, toMoneyCents } from "@/lib/utils/money";
import { generateDonationOrderId } from "@/lib/utils/order-id";
import {
  checkDonationCreateRateLimit,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import {
  buildWakafPledgeText,
  createDonationSchema,
  idempotencyKeySchema,
} from "@/lib/validations/donation";
import {
  calculatePackageAmount,
  type ProgramPackageSnapshot,
} from "@/lib/validations/program-package";

export interface DonationProgramRecord {
  id: string;
  title?: string;
  status: ProgramStatus;
  endDate: Date | null;
  categoryType?: ProgramCategoryType;
  organizerId?: string | null;
  organizerVerifiedActive?: boolean;
}

export interface DonationPackageRecord {
  id: string;
  title: string;
  unitLabel: string;
  unitAmount: { toString(): string } | number;
}

export interface CreatedDonationRef {
  id: string;
  orderId: string;
  userId?: string | null;
  programId?: string;
  amount?: { toString(): string } | number;
  packageId?: string | null;
  packageQuantity?: number | null;
}

export interface CreateDonationRepository {
  findProgramById(programId: string): Promise<DonationProgramRecord | null>;
  findActivePackageForProgram?(
    programId: string,
    packageId: string,
  ): Promise<DonationPackageRecord | null>;
  findByIdempotencyKey(key: string): Promise<CreatedDonationRef | null>;
  createPendingDonation(input: {
    orderId: string;
    idempotencyKey?: string;
    programId: string;
    userId: string | null;
    fundraiserReferralId?: string | null;
    donorName: string;
    donorEmail?: string;
    donorPhone?: string;
    onBehalfOf?: string;
    amount: number;
    packageId?: string | null;
    packageQuantity?: number | null;
    packageSnapshot?: ProgramPackageSnapshot | null;
    wakafPledgeText?: string | null;
    wakafAcceptedAt?: Date | null;
    isAnonymous: boolean;
    message?: string;
  }): Promise<CreatedDonationRef>;
  findReferralByCode?(code: string): Promise<{
    id: string;
    programId: string;
    fundraiserUserId: string;
    fundraiserActive: boolean;
  } | null>;
}

const prismaRepo: CreateDonationRepository = {
  findProgramById: async (programId) => {
    const row = await prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true,
        title: true,
        status: true,
        endDate: true,
        category: { select: { type: true } },
        organizerId: true,
        organizer: {
          select: {
            verificationStatus: true,
            user: { select: { isActive: true, role: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      endDate: row.endDate,
      categoryType: row.category.type,
      organizerId: row.organizerId,
      organizerVerifiedActive: isActiveVerifiedOrganizer(row.organizer),
    };
  },
  findActivePackageForProgram: (programId, packageId) =>
    prisma.programPackage.findFirst({
      where: { id: packageId, programId, isActive: true },
      select: { id: true, title: true, unitLabel: true, unitAmount: true },
    }),
  findByIdempotencyKey: (key) =>
    prisma.donation.findUnique({
      where: { idempotencyKey: key },
      select: {
        id: true,
        orderId: true,
        userId: true,
        programId: true,
        amount: true,
        packageId: true,
        packageQuantity: true,
      },
    }),
  createPendingDonation: (input) =>
    prisma.$transaction(async (tx) => {
      const donation = await tx.donation.create({
        data: {
          orderId: input.orderId,
          idempotencyKey: input.idempotencyKey ?? null,
          programId: input.programId,
          userId: input.userId,
          fundraiserReferralId: input.fundraiserReferralId ?? null,
          donorName: input.donorName,
          donorEmail: input.donorEmail ?? null,
          donorPhone: input.donorPhone ?? null,
          onBehalfOf: input.onBehalfOf ?? null,
          amount: input.amount,
          packageId: input.packageId ?? null,
          packageQuantity: input.packageQuantity ?? null,
          packageSnapshot: input.packageSnapshot
            ? (input.packageSnapshot as unknown as Prisma.InputJsonValue)
            : undefined,
          wakafPledgeText: input.wakafPledgeText ?? null,
          wakafAcceptedAt: input.wakafAcceptedAt ?? null,
          isAnonymous: input.isAnonymous,
          message: input.message ?? null,
          status: DonationStatus.PENDING,
        },
        select: { id: true, orderId: true },
      });

      if (input.message) {
        await tx.donationPrayer.create({
          data: {
            programId: input.programId,
            donationId: donation.id,
            displayName: input.donorName,
            isAnonymous: input.isAnonymous,
            message: input.message,
            status: PrayerStatus.PENDING,
          },
        });
      }

      return donation;
    }),
  findReferralByCode: async (code) => {
    const row = await prisma.fundraiserReferral.findUnique({
      where: { code },
      select: {
        id: true,
        programId: true,
        fundraiser: {
          select: {
            userId: true,
            isActive: true,
            user: { select: { isActive: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      programId: row.programId,
      fundraiserUserId: row.fundraiser.userId,
      fundraiserActive: row.fundraiser.isActive && row.fundraiser.user.isActive,
    };
  },
};

export interface CreateDonationContext {
  clientIp: string;
  sessionUserId?: string | null;
  idempotencyKey?: string | null;
  referralCode?: string | null;
}

export interface CreateDonationDeps {
  repo?: CreateDonationRepository;
  rateLimitStore?: AnyRateLimitStore;
  generateOrderId?: () => string;
}

export type CreateDonationResult =
  | { ok: true; donationId: string; orderId: string; deduplicated: boolean }
  | {
      ok: false;
      statusCode: 400 | 409 | 422 | 429;
      message: string;
      fieldErrors?: Record<string, string>;
      retryAfterSeconds?: number;
    };

function matchesDonationIdempotency(
  existing: CreatedDonationRef,
  expected: {
    userId: string | null;
    programId: string;
    amount: number;
    packageId: string | null;
    packageQuantity: number | null;
  },
): boolean {
  if (existing.userId !== undefined && existing.userId !== expected.userId) {
    return false;
  }
  if (existing.programId !== undefined && existing.programId !== expected.programId) {
    return false;
  }
  if (
    existing.amount !== undefined &&
    toMoneyCents(existing.amount) !== toMoneyCents(expected.amount)
  ) {
    return false;
  }
  if (existing.packageId !== undefined && (existing.packageId ?? null) !== expected.packageId) {
    return false;
  }
  if (
    existing.packageQuantity !== undefined &&
    (existing.packageQuantity ?? null) !== expected.packageQuantity
  ) {
    return false;
  }
  return true;
}

export async function createDonation(
  rawInput: unknown,
  context: CreateDonationContext,
  deps: CreateDonationDeps = {},
): Promise<CreateDonationResult> {
  const repo = deps.repo ?? prismaRepo;
  const store = deps.rateLimitStore ?? getDefaultRateLimitStore();
  const nextOrderId = deps.generateOrderId ?? generateDonationOrderId;

  const limit = await checkDonationCreateRateLimit(context.clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      statusCode: 429,
      message: `Terlalu banyak permintaan donasi. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  const parsed = createDonationSchema.safeParse(rawInput);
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
      message: "Data donasi tidak valid. Periksa kembali isian Anda.",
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

  const program = await repo.findProgramById(parsed.data.programId);
  if (!program || !canDonateToProgram(program.status, program.endDate)) {
    return {
      ok: false,
      statusCode: 422,
      message: "Program tidak aktif atau periode donasi telah berakhir.",
    };
  }
  if (program.organizerId !== null && program.organizerVerifiedActive === false) {
    return {
      ok: false,
      statusCode: 422,
      message:
        "Penyelenggara program saat ini tidak aktif atau verifikasinya dicabut.",
    };
  }

  let resolvedAmount = parsed.data.amount ?? 0;
  let packageId: string | null = null;
  let packageQuantity: number | null = null;
  let packageSnapshot: ProgramPackageSnapshot | null = null;

  if (parsed.data.packageId) {
    const pkg = repo.findActivePackageForProgram
      ? await repo.findActivePackageForProgram(program.id, parsed.data.packageId)
      : null;
    if (!pkg) {
      return {
        ok: false,
        statusCode: 422,
        message: "Paket donasi tidak ditemukan atau sudah tidak aktif.",
        fieldErrors: { packageId: "Paket donasi tidak tersedia." },
      };
    }
    const quantity = parsed.data.packageQuantity ?? 1;
    const calc = calculatePackageAmount(pkg.unitAmount, quantity);
    if (!calc.ok) {
      return {
        ok: false,
        statusCode: 400,
        message: calc.message,
        fieldErrors: { packageQuantity: calc.message },
      };
    }
    // Nominal selalu dihitung di server dari paket aktif, abaikan nominal client.
    resolvedAmount = calc.totalAmount;
    packageId = pkg.id;
    packageQuantity = quantity;
    packageSnapshot = {
      id: pkg.id,
      title: pkg.title,
      unitLabel: pkg.unitLabel,
      unitAmount: calc.unitAmountStr,
      quantity,
      totalAmount: formatMoneyCents(calc.totalCents),
    };
  }

  let wakafPledgeText: string | null = null;
  let wakafAcceptedAt: Date | null = null;
  if (program.categoryType === ProgramCategoryType.WAKAF) {
    if (parsed.data.wakafPledgeAccepted !== true) {
      return {
        ok: false,
        statusCode: 400,
        message: "Persetujuan ikrar niat wakaf wajib dicentang untuk program wakaf.",
        fieldErrors: {
          wakafPledgeAccepted:
            "Centang persetujuan ikrar niat wakaf sebelum melanjutkan pembayaran.",
        },
      };
    }
    wakafAcceptedAt = new Date();
    wakafPledgeText = buildWakafPledgeText({
      wakifName: parsed.data.donorName,
      onBehalfOf: parsed.data.onBehalfOf,
      amount: resolvedAmount,
      programTitle: program.title ?? "Program Wakaf",
    });
  }

  const expectedIdem = {
    userId: context.sessionUserId ?? null,
    programId: parsed.data.programId,
    amount: resolvedAmount,
    packageId,
    packageQuantity,
  };

  if (validatedIdempotencyKey) {
    const existing = await repo.findByIdempotencyKey(validatedIdempotencyKey);
    if (existing) {
      if (!matchesDonationIdempotency(existing, expectedIdem)) {
        return {
          ok: false,
          statusCode: 409,
          message: "Idempotency-Key sudah digunakan untuk transaksi berbeda.",
        };
      }
      return {
        ok: true,
        donationId: existing.id,
        orderId: existing.orderId,
        deduplicated: true,
      };
    }
  }

  let fundraiserReferralId: string | null = null;
  const rawReferralCode = context.referralCode?.trim().toUpperCase();
  if (rawReferralCode && repo.findReferralByCode) {
    const referral = await repo.findReferralByCode(rawReferralCode);
    const isSelfReferral =
      Boolean(context.sessionUserId) &&
      referral?.fundraiserUserId === context.sessionUserId;
    if (
      referral &&
      referral.fundraiserActive &&
      referral.programId === program.id &&
      !isSelfReferral
    ) {
      fundraiserReferralId = referral.id;
    }
  }

  const maxOrderRetries = 5;
  for (let attempt = 0; attempt < maxOrderRetries; attempt += 1) {
    const orderId = nextOrderId();
    try {
      const created = await repo.createPendingDonation({
        orderId,
        idempotencyKey: validatedIdempotencyKey,
        programId: program.id,
        // userId selalu berasal dari session server, bukan dari payload client.
        userId: context.sessionUserId ?? null,
        fundraiserReferralId,
        donorName: parsed.data.donorName,
        donorEmail: parsed.data.donorEmail,
        donorPhone: parsed.data.donorPhone,
        onBehalfOf: parsed.data.onBehalfOf,
        amount: resolvedAmount,
        packageId,
        packageQuantity,
        packageSnapshot,
        wakafPledgeText,
        wakafAcceptedAt,
        isAnonymous: parsed.data.isAnonymous,
        message: parsed.data.message,
      });

      return {
        ok: true,
        donationId: created.id,
        orderId: created.orderId,
        deduplicated: false,
      };
    } catch (error) {
      const targets = getUniqueViolationTarget(error);
      if (validatedIdempotencyKey && targets.includes("idempotency_key")) {
        const existing = await repo.findByIdempotencyKey(
          validatedIdempotencyKey,
        );
        if (existing) {
          if (!matchesDonationIdempotency(existing, expectedIdem)) {
            return {
              ok: false,
              statusCode: 409,
              message: "Idempotency-Key sudah digunakan untuk transaksi berbeda.",
            };
          }
          return {
            ok: true,
            donationId: existing.id,
            orderId: existing.orderId,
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

  throw new Error("Gagal membuat order ID unik setelah beberapa percobaan");
}
