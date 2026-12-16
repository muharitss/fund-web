import "server-only";
import type { DonationStatus, ZakatType } from "@prisma/client";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { prisma } from "@/lib/db/prisma";
import { signPayloadToken } from "@/lib/security/signed-token";
import {
  checkGuestLookupRateLimit,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import {
  guestLookupSchema,
  matchesTransactionContact,
} from "@/lib/validations/donation-lookup";

const GUEST_RECEIPT_TOKEN_TTL_MS = 30 * 60 * 1000;

export interface GuestTransactionMatch {
  kind: "DONATION" | "ZAKAT";
  orderId: string;
  donorEmail: string | null;
  donorPhone: string | null;
  amount: string;
  status: DonationStatus;
  label: string;
  createdAt: Date;
  paidAt: Date | null;
}

export interface GuestLookupRepository {
  findByOrderId(orderId: string): Promise<GuestTransactionMatch | null>;
}

const prismaRepo: GuestLookupRepository = {
  async findByOrderId(orderId) {
    const donation = await prisma.donation.findUnique({
      where: { orderId },
      select: {
        orderId: true,
        donorEmail: true,
        donorPhone: true,
        amount: true,
        status: true,
        createdAt: true,
        paidAt: true,
        program: { select: { title: true } },
      },
    });
    if (donation) {
      return {
        kind: "DONATION",
        orderId: donation.orderId,
        donorEmail: donation.donorEmail,
        donorPhone: donation.donorPhone,
        amount: donation.amount.toString(),
        status: donation.status,
        label: donation.program.title,
        createdAt: donation.createdAt,
        paidAt: donation.paidAt,
      };
    }

    const zakat = await prisma.zakatTransaction.findUnique({
      where: { orderId },
      select: {
        orderId: true,
        muzakkiEmail: true,
        muzakkiPhone: true,
        zakatType: true,
        amount: true,
        status: true,
        createdAt: true,
        paidAt: true,
      },
    });
    if (!zakat) return null;

    return {
      kind: "ZAKAT",
      orderId: zakat.orderId,
      donorEmail: zakat.muzakkiEmail,
      donorPhone: zakat.muzakkiPhone,
      amount: zakat.amount.toString(),
      status: zakat.status,
      label: ZAKAT_TYPE_LABELS[zakat.zakatType as ZakatType],
      createdAt: zakat.createdAt,
      paidAt: zakat.paidAt,
    };
  },
};

export type GuestLookupResult =
  | {
      ok: true;
      transaction: {
        kind: "DONATION" | "ZAKAT";
        orderId: string;
        amount: string;
        status: DonationStatus;
        label: string;
        createdAt: string;
        paidAt: string | null;
        statusPath: string;
        receiptToken: string | null;
      };
    }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export async function lookupGuestTransaction(
  rawInput: unknown,
  clientIp: string,
  deps: { repo?: GuestLookupRepository; rateLimitStore?: AnyRateLimitStore } = {},
): Promise<GuestLookupResult> {
  const store = deps.rateLimitStore ?? getDefaultRateLimitStore();
  const limit = await checkGuestLookupRateLimit(clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      message: `Terlalu banyak percobaan pelacakan. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
    };
  }

  const parsed = guestLookupSchema.safeParse(rawInput);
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
      message: "Periksa kembali Order ID dan data verifikasi Anda.",
      fieldErrors,
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const match = await repo.findByOrderId(parsed.data.orderId);
  if (
    !match ||
    !matchesTransactionContact(
      parsed.data.contact,
      match.donorEmail,
      match.donorPhone,
    )
  ) {
    return {
      ok: false,
      message: "Transaksi tidak ditemukan atau data verifikasi tidak cocok.",
    };
  }

  const statusPath =
    match.kind === "DONATION"
      ? `/donasi/status/${encodeURIComponent(match.orderId)}`
      : `/zakat/status/${encodeURIComponent(match.orderId)}`;

  const receiptToken =
    match.status === "PAID"
      ? signPayloadToken("guest-receipt", {
          orderId: match.orderId,
          exp: Date.now() + GUEST_RECEIPT_TOKEN_TTL_MS,
        })
      : null;

  return {
    ok: true,
    transaction: {
      kind: match.kind,
      orderId: match.orderId,
      amount: match.amount,
      status: match.status,
      label: match.label,
      createdAt: match.createdAt.toISOString(),
      paidAt: match.paidAt ? match.paidAt.toISOString() : null,
      statusPath,
      receiptToken,
    },
  };
}
