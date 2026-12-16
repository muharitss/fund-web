import "server-only";
import { DonationStatus, NotificationCategory, type ZakatType } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZAKAT_TYPE_LABELS } from "@/config/zakat";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider, type EmailProvider } from "@/lib/email";
import { createLogger } from "@/lib/logger";
import { constantTimeEquals } from "@/lib/security/timing";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import {
  getNotificationBaseUrl,
  maskEmailForLog,
  prismaDispatchLogStore,
  type DispatchLogStore,
} from "../services/dispatch-helpers";
import {
  createNotification,
  type NotificationWriter,
} from "../services/notifications";

const reminderLogger = createLogger("notifications/pending-reminders");

export interface ExpiringPendingOrder {
  kind: "DONATION" | "ZAKAT";
  orderId: string;
  userId: string | null;
  recipientEmail: string | null;
  emailReminder: boolean;
  amount: string;
  label: string;
  expiresAt: Date;
}

export interface PendingRemindersRepository extends DispatchLogStore {
  findExpiringPendingOrders(
    now: Date,
    until: Date,
    limit: number,
  ): Promise<ExpiringPendingOrder[]>;
  createInAppNotification: NotificationWriter["notification"]["create"];
}

const prismaRepo: PendingRemindersRepository = {
  ...prismaDispatchLogStore,
  async findExpiringPendingOrders(now, until, limit) {
    const [donations, zakats] = await Promise.all([
      prisma.donation.findMany({
        where: {
          status: DonationStatus.PENDING,
          payment: { expiresAt: { gt: now, lte: until } },
        },
        take: limit,
        orderBy: { createdAt: "asc" },
        select: {
          orderId: true,
          userId: true,
          donorEmail: true,
          amount: true,
          program: { select: { title: true } },
          payment: { select: { expiresAt: true } },
          user: {
            select: {
              email: true,
              notificationPreference: { select: { emailReminder: true } },
            },
          },
        },
      }),
      prisma.zakatTransaction.findMany({
        where: {
          status: DonationStatus.PENDING,
          payment: { expiresAt: { gt: now, lte: until } },
        },
        take: limit,
        orderBy: { createdAt: "asc" },
        select: {
          orderId: true,
          userId: true,
          muzakkiEmail: true,
          zakatType: true,
          amount: true,
          payment: { select: { expiresAt: true } },
          user: {
            select: {
              email: true,
              notificationPreference: { select: { emailReminder: true } },
            },
          },
        },
      }),
    ]);

    const combined: ExpiringPendingOrder[] = [];
    for (const d of donations) {
      if (!d.payment?.expiresAt) continue;
      combined.push({
        kind: "DONATION",
        orderId: d.orderId,
        userId: d.userId,
        recipientEmail: d.donorEmail ?? d.user?.email ?? null,
        emailReminder: d.user?.notificationPreference?.emailReminder ?? true,
        amount: d.amount.toString(),
        label: d.program.title,
        expiresAt: d.payment.expiresAt,
      });
    }
    for (const z of zakats) {
      if (!z.payment?.expiresAt) continue;
      combined.push({
        kind: "ZAKAT",
        orderId: z.orderId,
        userId: z.userId,
        recipientEmail: z.muzakkiEmail ?? z.user?.email ?? null,
        emailReminder: z.user?.notificationPreference?.emailReminder ?? true,
        amount: z.amount.toString(),
        label: ZAKAT_TYPE_LABELS[z.zakatType as ZakatType],
        expiresAt: z.payment.expiresAt,
      });
    }
    return combined.slice(0, limit);
  },
  createInAppNotification: (args) => prisma.notification.create(args),
};

export interface PendingRemindersSummary {
  checked: number;
  reminded: number;
  skipped: number;
  errors: number;
}

export async function runPendingPaymentReminders(
  options: { leadHours?: number; limit?: number } = {},
  deps: {
    repo?: PendingRemindersRepository;
    emailProvider?: EmailProvider;
    now?: () => Date;
  } = {},
): Promise<PendingRemindersSummary> {
  const repo = deps.repo ?? prismaRepo;
  const emailProvider = deps.emailProvider ?? getEmailProvider();
  const now = (deps.now ?? (() => new Date()))();
  const leadHours = Math.max(0.5, Math.min(24, options.leadHours ?? 2));
  const until = new Date(now.getTime() + leadHours * 60 * 60 * 1000);
  const limit = Math.max(1, Math.min(200, options.limit ?? 50));

  const orders = await repo.findExpiringPendingOrders(now, until, limit);
  const summary: PendingRemindersSummary = {
    checked: orders.length,
    reminded: 0,
    skipped: 0,
    errors: 0,
  };

  for (const order of orders) {
    const dedupeKey = `pending_reminder:${order.orderId}`;
    const claimed = await repo.claimDispatch({
      dedupeKey,
      channel: "REMINDER",
      eventType: "PENDING_REMINDER",
      recipient: order.userId ?? (order.recipientEmail ? maskEmailForLog(order.recipientEmail) : order.orderId),
      status: "SENT",
    });

    if (!claimed) {
      summary.skipped += 1;
      continue;
    }

    const formattedAmount = formatRupiah(order.amount);
    const statusPath =
      order.kind === "ZAKAT"
        ? `/zakat/status/${encodeURIComponent(order.orderId)}`
        : `/donasi/status/${encodeURIComponent(order.orderId)}`;
    const statusUrl = `${getNotificationBaseUrl()}${statusPath}`;
    const deadlineText = `${formatDate(order.expiresAt, "datetime")} WIB`;

    try {
      if (order.userId) {
        await createNotification(
          { notification: { create: repo.createInAppNotification } },
          {
            userId: order.userId,
            type: "PENDING_PAYMENT_REMINDER",
            category: NotificationCategory.REMINDER,
            title: `Selesaikan Pembayaran ${order.orderId}`,
            body: `Transaksi ${order.label} sebesar ${formattedAmount} akan kedaluwarsa pada ${deadlineText}.`,
            actionUrl: statusPath,
          },
        );
      }

      if (order.recipientEmail && order.emailReminder) {
        await emailProvider.send({
          to: order.recipientEmail,
          subject: `Pengingat Pembayaran ${order.orderId} (${formattedAmount})`,
          text: `Pembayaran Anda untuk ${order.label} sebesar ${formattedAmount} (${order.orderId}) akan berakhir pada ${deadlineText}.\n\nLanjutkan pembayaran:\n${statusUrl}`,
          html: `<p>Pembayaran Anda untuk <strong>${order.label}</strong> sebesar <strong>${formattedAmount}</strong> (${order.orderId}) akan berakhir pada <strong>${deadlineText}</strong>.</p><p><a href="${statusUrl}">Lanjutkan pembayaran sekarang</a></p>`,
        });
      }

      summary.reminded += 1;
    } catch (err) {
      summary.errors += 1;
      await repo.updateDispatchStatus?.(dedupeKey, "FAILED");
      reminderLogger.warn("Gagal mengirim pengingat transaksi pending", {
        orderId: order.orderId,
        meta: { error: err instanceof Error ? err.message : "unknown" },
      });
    }
  }

  return summary;
}

function extractBearerToken(request: Request): string {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return "";
  return header.slice(7).trim();
}

export async function handleCronPendingRemindersRequest(
  request: Request,
  deps: {
    cronSecret?: string;
    runJob?: () => Promise<PendingRemindersSummary>;
  } = {},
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
    const summary = await (deps.runJob ?? (() => runPendingPaymentReminders()))();
    return NextResponse.json(
      { ok: true, summary },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal menjalankan job pengingat pending." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
