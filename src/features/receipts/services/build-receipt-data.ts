import "server-only";
import { DonationStatus, ProgramCategoryType, type ZakatType } from "@prisma/client";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { getSiteSettings, type LegalItem } from "@/features/settings/services/get-site-settings";
import { prisma } from "@/lib/db/prisma";
import { formatDate, formatRupiah } from "@/lib/utils/format";

export type ReceiptKind = "DONATION" | "ZAKAT";

export interface ReceiptDocumentData {
  kind: ReceiptKind;
  documentNumber: string;
  documentTitle: string;
  orderId: string;
  status: DonationStatus;
  userId: string | null;
  donorEmail: string | null;
  donorPhone: string | null;
  payerName: string;
  isAnonymous: boolean;
  onBehalfOf: string | null;
  fundLabel: string;
  amount: string;
  formattedAmount: string;
  paymentType: string;
  paidAt: Date | null;
  formattedPaidAt: string;
  isWakaf: boolean;
  wakafPledgeText: string | null;
  formattedWakafAcceptedAt: string | null;
  verificationUrl: string;
  isDemo: boolean;
  org: {
    name: string;
    address: string | null;
    legalItems: LegalItem[];
  };
}

export interface PublicDocumentVerificationDTO {
  kind: ReceiptKind;
  documentNumber: string;
  orderId: string;
  status: DonationStatus;
  isVerifiedPaid: boolean;
  fundLabel: string;
  formattedAmount: string;
  formattedPaidAt: string | null;
  orgName: string;
  isDemo: boolean;
}

export interface ReceiptRecord {
  kind: ReceiptKind;
  orderId: string;
  status: DonationStatus;
  userId: string | null;
  donorEmail: string | null;
  donorPhone: string | null;
  payerName: string;
  isAnonymous: boolean;
  onBehalfOf: string | null;
  fundLabel: string;
  amount: string;
  paymentType: string | null;
  paidAt: Date | null;
  isWakaf?: boolean;
  wakafPledgeText?: string | null;
  wakafAcceptedAt?: Date | null;
  isDemo: boolean;
}

export interface ReceiptRepository {
  findByOrderId(orderId: string): Promise<ReceiptRecord | null>;
}

const prismaRepo: ReceiptRepository = {
  async findByOrderId(orderId) {
    const donation = await prisma.donation.findUnique({
      where: { orderId },
      select: {
        orderId: true,
        status: true,
        userId: true,
        donorName: true,
        donorEmail: true,
        donorPhone: true,
        onBehalfOf: true,
        isAnonymous: true,
        amount: true,
        paidAt: true,
        wakafPledgeText: true,
        wakafAcceptedAt: true,
        isDemo: true,
        program: {
          select: {
            title: true,
            category: { select: { type: true } },
          },
        },
        payment: { select: { paymentType: true } },
      },
    });

    if (donation) {
      const isWakaf = donation.program.category?.type === ProgramCategoryType.WAKAF;
      return {
        kind: "DONATION",
        orderId: donation.orderId,
        status: donation.status,
        userId: donation.userId,
        donorEmail: donation.donorEmail,
        donorPhone: donation.donorPhone,
        payerName: donation.donorName,
        isAnonymous: donation.isAnonymous,
        onBehalfOf: donation.onBehalfOf,
        fundLabel: donation.program.title,
        amount: donation.amount.toString(),
        paymentType: donation.payment?.paymentType ?? null,
        paidAt: donation.paidAt,
        isWakaf,
        wakafPledgeText: donation.wakafPledgeText ?? null,
        wakafAcceptedAt: donation.wakafAcceptedAt ?? null,
        isDemo: donation.isDemo,
      };
    }

    const zakat = await prisma.zakatTransaction.findUnique({
      where: { orderId },
      select: {
        orderId: true,
        status: true,
        userId: true,
        muzakkiName: true,
        muzakkiEmail: true,
        muzakkiPhone: true,
        zakatType: true,
        isAnonymous: true,
        amount: true,
        paidAt: true,
        isDemo: true,
        payment: { select: { paymentType: true } },
      },
    });

    if (!zakat) return null;

    return {
      kind: "ZAKAT",
      orderId: zakat.orderId,
      status: zakat.status,
      userId: zakat.userId,
      donorEmail: zakat.muzakkiEmail,
      donorPhone: zakat.muzakkiPhone,
      payerName: zakat.muzakkiName,
      isAnonymous: zakat.isAnonymous,
      onBehalfOf: null,
      fundLabel: ZAKAT_TYPE_LABELS[zakat.zakatType as ZakatType],
      amount: zakat.amount.toString(),
      paymentType: zakat.payment?.paymentType ?? null,
      paidAt: zakat.paidAt,
      isDemo: zakat.isDemo,
    };
  },
};

function getAppBaseUrl(): string {
  const url =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

export function buildDocumentNumber(
  kind: ReceiptKind,
  orderId: string,
  isWakaf = false,
): string {
  if (kind === "ZAKAT") return `BSZ-${orderId}`;
  if (isWakaf) return `SWK-${orderId}`;
  return `KW-DON-${orderId}`;
}

export async function buildReceiptData(
  orderId: string,
  deps: {
    repo?: ReceiptRepository;
    getSettings?: typeof getSiteSettings;
  } = {},
): Promise<ReceiptDocumentData | null> {
  const cleanOrderId = orderId.trim();
  if (!cleanOrderId) return null;

  const repo = deps.repo ?? prismaRepo;
  const record = await repo.findByOrderId(cleanOrderId);
  if (!record) return null;

  const settings = await (deps.getSettings ?? getSiteSettings)();

  const isWakaf = record.kind === "DONATION" && Boolean(record.isWakaf);

  return {
    kind: record.kind,
    documentNumber: buildDocumentNumber(record.kind, record.orderId, isWakaf),
    documentTitle:
      record.kind === "ZAKAT"
        ? "BUKTI SETOR ZAKAT (BSZ)"
        : isWakaf
          ? "SERTIFIKAT WAKAF DIGITAL"
          : "KWITANSI DONASI RESMI",
    orderId: record.orderId,
    status: record.status,
    userId: record.userId,
    donorEmail: record.donorEmail,
    donorPhone: record.donorPhone,
    payerName: record.payerName,
    isAnonymous: record.isAnonymous,
    onBehalfOf: record.onBehalfOf,
    fundLabel: record.fundLabel,
    amount: record.amount,
    formattedAmount: formatRupiah(record.amount),
    paymentType: (record.paymentType ?? "Midtrans").toUpperCase(),
    paidAt: record.paidAt,
    formattedPaidAt: record.paidAt
      ? `${formatDate(record.paidAt, "datetime")} WIB`
      : "-",
    isWakaf,
    wakafPledgeText: record.wakafPledgeText ?? null,
    formattedWakafAcceptedAt: record.wakafAcceptedAt
      ? `${formatDate(record.wakafAcceptedAt, "datetime")} WIB`
      : null,
    verificationUrl: `${getAppBaseUrl()}/verifikasi-dokumen/${encodeURIComponent(record.orderId)}`,
    isDemo: record.isDemo,
    org: {
      name: settings.org.name,
      address: settings.org.address,
      legalItems: settings.legal.items.filter((item) => !item.isPlaceholder),
    },
  };
}

export async function getPublicDocumentVerification(
  orderId: string,
  deps: {
    repo?: ReceiptRepository;
    getSettings?: typeof getSiteSettings;
  } = {},
): Promise<PublicDocumentVerificationDTO | null> {
  const data = await buildReceiptData(orderId, deps);
  if (!data) return null;

  return {
    kind: data.kind,
    documentNumber: data.documentNumber,
    orderId: data.orderId,
    status: data.status,
    isVerifiedPaid: data.status === DonationStatus.PAID,
    fundLabel: data.fundLabel,
    formattedAmount: data.formattedAmount,
    formattedPaidAt: data.paidAt ? data.formattedPaidAt : null,
    orgName: data.org.name,
    isDemo: data.isDemo,
  };
}
