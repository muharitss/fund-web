import "server-only";
import { DonationStatus, NotificationCategory, type ZakatType } from "@prisma/client";
import { FIDYAH_KAFARAT_LABELS, ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider, type EmailProvider } from "@/lib/email";
import { createLogger } from "@/lib/logger";
import {
  getWhatsAppProvider,
  type WhatsAppNotificationProvider,
} from "@/lib/notifications/whatsapp-provider";
import { formatRupiah } from "@/lib/utils/format";
import {
  getNotificationBaseUrl,
  maskEmailForLog,
  prismaDispatchLogStore,
  type DispatchLogStore,
} from "./dispatch-helpers";
import { createNotification, type NotificationWriter } from "./notifications";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "./preferences";

const receiptNotifyLogger = createLogger("notifications/transaction-receipt");

export interface PaidOrderNotificationTarget {
  kind: "DONATION" | "ZAKAT" | "FIDYAH_KAFARAT";
  id: string;
  orderId: string;
  status: DonationStatus;
  userId: string | null;
  recipientEmail: string | null;
  recipientPhone: string | null;
  amount: string;
  label: string;
  preference: {
    emailReceipt: boolean;
    whatsappOptIn: boolean;
  };
}

export interface TransactionReceiptRepository extends DispatchLogStore {
  findPaidOrder(orderId: string): Promise<PaidOrderNotificationTarget | null>;
  createInAppNotification: NotificationWriter["notification"]["create"];
}

const prismaRepo: TransactionReceiptRepository = {
  ...prismaDispatchLogStore,
  async findPaidOrder(orderId) {
    const donation = await prisma.donation.findUnique({
      where: { orderId },
      select: {
        id: true,
        orderId: true,
        status: true,
        userId: true,
        donorEmail: true,
        donorPhone: true,
        amount: true,
        program: { select: { title: true } },
        user: {
          select: {
            email: true,
            notificationPreference: {
              select: { emailReceipt: true, whatsappOptIn: true },
            },
          },
        },
      },
    });

    if (donation) {
      if (donation.status !== DonationStatus.PAID) return null;
      return {
        kind: "DONATION",
        id: donation.id,
        orderId: donation.orderId,
        status: donation.status,
        userId: donation.userId,
        recipientEmail: donation.donorEmail ?? donation.user?.email ?? null,
        recipientPhone: donation.donorPhone ?? null,
        amount: donation.amount.toString(),
        label: donation.program.title,
        preference: donation.user?.notificationPreference ?? {
          emailReceipt: DEFAULT_NOTIFICATION_PREFERENCES.emailReceipt,
          whatsappOptIn: DEFAULT_NOTIFICATION_PREFERENCES.whatsappOptIn,
        },
      };
    }

    const zakat = await prisma.zakatTransaction.findUnique({
      where: { orderId },
      select: {
        id: true,
        orderId: true,
        status: true,
        userId: true,
        muzakkiEmail: true,
        muzakkiPhone: true,
        zakatType: true,
        amount: true,
        user: {
          select: {
            email: true,
            notificationPreference: {
              select: { emailReceipt: true, whatsappOptIn: true },
            },
          },
        },
      },
    });

    if (zakat) {
      if (zakat.status !== DonationStatus.PAID) return null;
      return {
        kind: "ZAKAT",
        id: zakat.id,
        orderId: zakat.orderId,
        status: zakat.status,
        userId: zakat.userId,
        recipientEmail: zakat.muzakkiEmail ?? zakat.user?.email ?? null,
        recipientPhone: zakat.muzakkiPhone ?? null,
        amount: zakat.amount.toString(),
        label: ZAKAT_TYPE_LABELS[zakat.zakatType as ZakatType],
        preference: zakat.user?.notificationPreference ?? {
          emailReceipt: DEFAULT_NOTIFICATION_PREFERENCES.emailReceipt,
          whatsappOptIn: DEFAULT_NOTIFICATION_PREFERENCES.whatsappOptIn,
        },
      };
    }

    const fidyah = await prisma.fidyahKafaratTransaction.findUnique({
      where: { orderId },
      select: {
        id: true,
        orderId: true,
        status: true,
        userId: true,
        payerEmail: true,
        payerPhone: true,
        type: true,
        amount: true,
        user: {
          select: {
            email: true,
            notificationPreference: {
              select: { emailReceipt: true, whatsappOptIn: true },
            },
          },
        },
      },
    });

    if (!fidyah || fidyah.status !== DonationStatus.PAID) return null;

    return {
      kind: "FIDYAH_KAFARAT",
      id: fidyah.id,
      orderId: fidyah.orderId,
      status: fidyah.status,
      userId: fidyah.userId,
      recipientEmail: fidyah.payerEmail ?? fidyah.user?.email ?? null,
      recipientPhone: fidyah.payerPhone ?? null,
      amount: fidyah.amount.toString(),
      label: FIDYAH_KAFARAT_LABELS[fidyah.type],
      preference: fidyah.user?.notificationPreference ?? {
        emailReceipt: DEFAULT_NOTIFICATION_PREFERENCES.emailReceipt,
        whatsappOptIn: DEFAULT_NOTIFICATION_PREFERENCES.whatsappOptIn,
      },
    };
  },
  createInAppNotification: (args) => prisma.notification.create(args),
};

export interface DispatchReceiptSummary {
  inAppSent: boolean;
  emailSent: boolean;
  whatsappSent: boolean;
}

export async function dispatchTransactionReceipt(
  orderId: string,
  deps: {
    repo?: TransactionReceiptRepository;
    emailProvider?: EmailProvider;
    whatsappProvider?: WhatsAppNotificationProvider;
  } = {},
): Promise<DispatchReceiptSummary> {
  const repo = deps.repo ?? prismaRepo;
  const target = await repo.findPaidOrder(orderId);
  if (!target || target.status !== DonationStatus.PAID) {
    return { inAppSent: false, emailSent: false, whatsappSent: false };
  }

  const formattedAmount = formatRupiah(target.amount);
  const statusUrl =
    target.kind === "ZAKAT" || target.kind === "FIDYAH_KAFARAT"
      ? `${getNotificationBaseUrl()}/zakat/status/${encodeURIComponent(target.orderId)}`
      : `${getNotificationBaseUrl()}/donasi/status/${encodeURIComponent(target.orderId)}`;
  const actionUrl =
    target.kind === "ZAKAT"
      ? `/akun/riwayat/zakat/${target.id}`
      : target.kind === "FIDYAH_KAFARAT"
        ? `/zakat/status/${encodeURIComponent(target.orderId)}`
        : `/akun/riwayat/${target.id}`;

  let inAppSent = false;
  let emailSent = false;
  let whatsappSent = false;

  if (target.userId) {
    const inAppKey = `paid_receipt:${target.orderId}:in_app`;
    const claimed = await repo.claimDispatch({
      dedupeKey: inAppKey,
      channel: "IN_APP",
      eventType: "TRANSACTION_PAID",
      recipient: target.userId,
      status: "SENT",
    });
    if (claimed) {
      try {
        await createNotification(
          { notification: { create: repo.createInAppNotification } },
          {
            userId: target.userId,
            type:
              target.kind === "ZAKAT" ? "ZAKAT_PAID" : "DONATION_PAID",
            category: NotificationCategory.TRANSACTION,
            title:
              target.kind === "ZAKAT"
                ? `Pembayaran ${target.label} Berhasil`
                : `Donasi ${formattedAmount} Diterima`,
            body: `Transaksi ${target.orderId} sebesar ${formattedAmount} untuk ${target.label} telah lunas.`,
            actionUrl,
          },
        );
        inAppSent = true;
      } catch (err) {
        await repo.updateDispatchStatus?.(inAppKey, "FAILED");
        receiptNotifyLogger.warn("Gagal membuat notifikasi in-app transaksi", {
          orderId: target.orderId,
          meta: { error: err instanceof Error ? err.message : "unknown" },
        });
      }
    }
  }

  if (target.recipientEmail && target.preference.emailReceipt) {
    const emailKey = `paid_receipt:${target.orderId}:email`;
    const claimed = await repo.claimDispatch({
      dedupeKey: emailKey,
      channel: "EMAIL",
      eventType: "TRANSACTION_PAID",
      recipient: maskEmailForLog(target.recipientEmail),
      status: "SENT",
    });
    if (claimed) {
      try {
        const provider = deps.emailProvider ?? getEmailProvider();
        const subject =
          target.kind === "ZAKAT"
            ? `Bukti Pembayaran ${target.label} (${target.orderId})`
            : `Bukti Donasi ${target.label} (${target.orderId})`;
        await provider.send({
          to: target.recipientEmail,
          subject,
          text: `Terima kasih, transaksi ${target.orderId} sebesar ${formattedAmount} untuk ${target.label} telah kami terima (PAID).\n\nLihat status & unduh kwitansi/BSZ:\n${statusUrl}`,
          html: `<p>Terima kasih, transaksi <strong>${target.orderId}</strong> sebesar <strong>${formattedAmount}</strong> untuk <strong>${target.label}</strong> telah kami terima (<strong>PAID</strong>).</p><p><a href="${statusUrl}">Lihat status transaksi &amp; unduh dokumen</a></p>`,
        });
        emailSent = true;
      } catch (err) {
        await repo.updateDispatchStatus?.(emailKey, "FAILED");
        receiptNotifyLogger.warn("Gagal mengirim email bukti pembayaran", {
          orderId: target.orderId,
          meta: {
            recipient: maskEmailForLog(target.recipientEmail),
            error: err instanceof Error ? err.message : "unknown",
          },
        });
      }
    }
  }

  if (target.recipientPhone && target.preference.whatsappOptIn) {
    const waKey = `paid_receipt:${target.orderId}:whatsapp`;
    const claimed = await repo.claimDispatch({
      dedupeKey: waKey,
      channel: "WHATSAPP",
      eventType: "TRANSACTION_PAID",
      recipient: `***${target.recipientPhone.slice(-4)}`,
      status: "SENT",
    });
    if (claimed) {
      try {
        const waProvider = deps.whatsappProvider ?? getWhatsAppProvider();
        const waRes = await waProvider.sendMessage({
          to: target.recipientPhone,
          message: `Jazakumullahu khairan. Pembayaran ${target.orderId} sebesar ${formattedAmount} untuk ${target.label} telah berhasil. Detail: ${statusUrl}`,
        });
        whatsappSent = Boolean(waRes.ok && !waRes.skipped);
      } catch (err) {
        await repo.updateDispatchStatus?.(waKey, "FAILED");
        receiptNotifyLogger.warn("Gagal mengirim notifikasi WhatsApp", {
          orderId: target.orderId,
          meta: { error: err instanceof Error ? err.message : "unknown" },
        });
      }
    }
  }

  return { inAppSent, emailSent, whatsappSent };
}
