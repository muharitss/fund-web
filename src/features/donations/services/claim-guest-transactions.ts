import "server-only";
import { AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider, type EmailProvider } from "@/lib/email";
import { signPayloadToken, verifyPayloadToken } from "@/lib/security/signed-token";
import {
  checkGuestClaimEmailRateLimit,
  getDefaultAuthRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";

const CLAIM_TOKEN_TTL_MS = 30 * 60 * 1000;

export interface ClaimEmailTokenPayload {
  userId: string;
  email: string;
  exp: number;
}

export function createGuestClaimVerificationToken(
  userId: string,
  email: string,
  nowMs: number = Date.now(),
): string {
  return signPayloadToken("guest-claim-email", {
    userId,
    email: email.trim().toLowerCase(),
    exp: nowMs + CLAIM_TOKEN_TTL_MS,
  });
}

export function verifyGuestClaimVerificationToken(
  token: string,
  nowMs: number = Date.now(),
): ClaimEmailTokenPayload | null {
  return verifyPayloadToken<ClaimEmailTokenPayload>(
    "guest-claim-email",
    token,
    nowMs,
  );
}

export interface ClaimGuestRepository {
  findUser(userId: string): Promise<{
    id: string;
    email: string;
    name: string | null;
    emailVerified: Date | null;
    isActive: boolean;
  } | null>;
  countClaimableByEmail(email: string): Promise<{
    donations: number;
    zakat: number;
  }>;
  claimByEmailTransaction(input: {
    userId: string;
    email: string;
    markEmailVerifiedAt: Date | null;
    ip: string;
  }): Promise<{
    claimedDonationIds: string[];
    claimedZakatIds: string[];
  }>;
}

const prismaRepo: ClaimGuestRepository = {
  findUser(userId) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        emailVerified: true,
        isActive: true,
      },
    });
  },
  async countClaimableByEmail(email) {
    const [donations, zakat] = await Promise.all([
      prisma.donation.count({
        where: {
          userId: null,
          donorEmail: { equals: email, mode: "insensitive" },
        },
      }),
      prisma.zakatTransaction.count({
        where: {
          userId: null,
          muzakkiEmail: { equals: email, mode: "insensitive" },
        },
      }),
    ]);
    return { donations, zakat };
  },
  async claimByEmailTransaction({ userId, email, markEmailVerifiedAt, ip }) {
    return prisma.$transaction(async (tx) => {
      if (markEmailVerifiedAt) {
        await tx.user.updateMany({
          where: { id: userId, emailVerified: null },
          data: { emailVerified: markEmailVerifiedAt },
        });
      }

      const [pendingDonations, pendingZakat] = await Promise.all([
        tx.donation.findMany({
          where: {
            userId: null,
            donorEmail: { equals: email, mode: "insensitive" },
          },
          select: { id: true },
        }),
        tx.zakatTransaction.findMany({
          where: {
            userId: null,
            muzakkiEmail: { equals: email, mode: "insensitive" },
          },
          select: { id: true },
        }),
      ]);

      const donationIds = pendingDonations.map((d) => d.id);
      const zakatIds = pendingZakat.map((z) => z.id);

      if (donationIds.length > 0) {
        await tx.donation.updateMany({
          where: { id: { in: donationIds }, userId: null },
          data: { userId },
        });
      }

      if (zakatIds.length > 0) {
        await tx.zakatTransaction.updateMany({
          where: { id: { in: zakatIds }, userId: null },
          data: { userId },
        });
      }

      if (donationIds.length > 0 || zakatIds.length > 0) {
        await writeAuditLog(tx, {
          actorId: userId,
          actorType: AuditActorType.USER,
          action: AUDIT_ACTIONS.GUEST_TRANSACTIONS_CLAIMED,
          entityType: "User",
          entityId: userId,
          after: {
            donationIds,
            zakatIds,
            totalClaimed: donationIds.length + zakatIds.length,
          },
          ip,
        });
      }

      return { claimedDonationIds: donationIds, claimedZakatIds: zakatIds };
    });
  },
};

export interface ClaimGuestSummary {
  claimableDonations: number;
  claimableZakat: number;
  totalClaimable: number;
  emailVerified: boolean;
  email: string;
}

export async function getClaimableGuestSummary(
  userId: string,
  deps: { repo?: ClaimGuestRepository } = {},
): Promise<ClaimGuestSummary | null> {
  const repo = deps.repo ?? prismaRepo;
  const user = await repo.findUser(userId);
  if (!user || !user.isActive) return null;

  const counts = await repo.countClaimableByEmail(user.email);
  return {
    claimableDonations: counts.donations,
    claimableZakat: counts.zakat,
    totalClaimable: counts.donations + counts.zakat,
    emailVerified: Boolean(user.emailVerified),
    email: user.email,
  };
}

export async function sendGuestClaimVerificationEmail(
  userId: string,
  clientIp: string,
  deps: {
    repo?: ClaimGuestRepository;
    emailProvider?: EmailProvider;
    rateLimitStore?: AnyRateLimitStore;
  } = {},
): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  const store = deps.rateLimitStore ?? getDefaultAuthRateLimitStore();
  const limit = await checkGuestClaimEmailRateLimit(userId, clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      message: `Terlalu banyak permintaan verifikasi. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const user = await repo.findUser(userId);
  if (!user || !user.isActive) {
    return { ok: false, message: "Akun tidak ditemukan atau tidak aktif." };
  }

  const token = createGuestClaimVerificationToken(user.id, user.email);
  const baseUrl = (
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
  const claimUrl = `${baseUrl}/akun/riwayat?claimToken=${encodeURIComponent(token)}`;

  const provider = deps.emailProvider ?? getEmailProvider();
  await provider.send({
    to: user.email,
    subject: "Verifikasi Email untuk Klaim Riwayat Donasi",
    text: [
      `Assalamu'alaikum ${user.name ?? "Sahabat Baik"},`,
      "",
      "Klik tautan berikut untuk memverifikasi kepemilikan email dan menautkan riwayat donasi/zakat guest ke akun Anda:",
      claimUrl,
      "",
      "Tautan ini berlaku selama 30 menit.",
    ].join("\n"),
  });

  return {
    ok: true,
    message:
      "Tautan verifikasi kepemilikan email telah dikirim ke kotak masuk Anda.",
  };
}

export type ClaimGuestResult =
  | {
      ok: true;
      claimedDonations: number;
      claimedZakat: number;
      message: string;
    }
  | { ok: false; message: string };

export async function claimGuestTransactions(
  input: {
    userId: string;
    claimToken?: string;
    ip: string;
  },
  deps: { repo?: ClaimGuestRepository; now?: () => Date } = {},
): Promise<ClaimGuestResult> {
  const repo = deps.repo ?? prismaRepo;
  const user = await repo.findUser(input.userId);
  if (!user || !user.isActive) {
    return { ok: false, message: "Akun tidak ditemukan atau tidak aktif." };
  }

  const now = deps.now ? deps.now() : new Date();
  let markEmailVerifiedAt: Date | null = null;

  if (!user.emailVerified) {
    const payload = input.claimToken
      ? verifyGuestClaimVerificationToken(input.claimToken, now.getTime())
      : null;
    if (
      !payload ||
      payload.userId !== user.id ||
      payload.email !== user.email.trim().toLowerCase()
    ) {
      return {
        ok: false,
        message:
          "Email akun Anda belum terverifikasi. Gunakan tautan verifikasi email terlebih dahulu sebelum mengklaim riwayat.",
      };
    }
    markEmailVerifiedAt = now;
  }

  const { claimedDonationIds, claimedZakatIds } =
    await repo.claimByEmailTransaction({
      userId: user.id,
      email: user.email,
      markEmailVerifiedAt,
      ip: input.ip,
    });

  const total = claimedDonationIds.length + claimedZakatIds.length;
  return {
    ok: true,
    claimedDonations: claimedDonationIds.length,
    claimedZakat: claimedZakatIds.length,
    message:
      total > 0
        ? `${total} transaksi guest berhasil ditautkan ke akun Anda.`
        : "Tidak ada transaksi guest baru yang cocok untuk ditautkan.",
  };
}
