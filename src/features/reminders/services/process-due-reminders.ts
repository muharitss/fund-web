import "server-only";
import {
  NotificationCategory,
  WorshipReminderFrequency,
  WorshipReminderType,
} from "@prisma/client";
import { NextResponse } from "next/server";
import {
  getNotificationBaseUrl,
  prismaDispatchLogStore,
  type DispatchLogStore,
} from "@/features/notifications/services/dispatch-helpers";
import {
  createNotification,
  type NotificationWriter,
} from "@/features/notifications/services/notifications";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider, type EmailProvider } from "@/lib/email";
import { createLogger } from "@/lib/logger";
import { constantTimeEquals } from "@/lib/security/timing";
import { formatJakartaDateInput, formatRupiah } from "@/lib/utils/format";
import { advanceReminderNextRunAt } from "@/lib/validations/reminder";

const worshipReminderLogger = createLogger("reminders/process-due");

export interface DueWorshipReminder {
  id: string;
  userId: string;
  type: WorshipReminderType;
  title: string | null;
  programId: string | null;
  programTitle: string | null;
  suggestedAmount: string | null;
  frequency: WorshipReminderFrequency;
  nextRunAt: Date;
  lastNotifiedAt: Date | null;
  userEmail: string | null;
  userName: string | null;
  emailReminderEnabled: boolean;
}

export interface ProcessDueRemindersRepository extends DispatchLogStore {
  findDueReminders(now: Date, limit: number): Promise<DueWorshipReminder[]>;
  claimAndAdvanceReminder(input: {
    id: string;
    expectedNextRunAt: Date;
    expectedLastNotifiedAt: Date | null;
    newNextRunAt: Date;
    notifiedAt: Date;
  }): Promise<boolean>;
  createInAppNotification: NotificationWriter["notification"]["create"];
  isEmailOptedOut?(email: string): Promise<boolean>;
}

const prismaRepo: ProcessDueRemindersRepository = {
  ...prismaDispatchLogStore,
  async findDueReminders(now, limit) {
    const rows = await prisma.worshipReminder.findMany({
      where: { isActive: true, nextRunAt: { lte: now } },
      orderBy: { nextRunAt: "asc" },
      take: limit,
      select: {
        id: true,
        userId: true,
        type: true,
        title: true,
        programId: true,
        suggestedAmount: true,
        frequency: true,
        nextRunAt: true,
        lastNotifiedAt: true,
        program: { select: { title: true } },
        user: {
          select: {
            email: true,
            name: true,
            isActive: true,
            notificationPreference: { select: { emailReminder: true } },
          },
        },
      },
    });

    return rows
      .filter((r) => r.user.isActive)
      .map((r) => ({
        id: r.id,
        userId: r.userId,
        type: r.type,
        title: r.title,
        programId: r.programId,
        programTitle: r.program?.title ?? null,
        suggestedAmount: r.suggestedAmount?.toString() ?? null,
        frequency: r.frequency,
        nextRunAt: r.nextRunAt,
        lastNotifiedAt: r.lastNotifiedAt,
        userEmail: r.user.email,
        userName: r.user.name,
        emailReminderEnabled: r.user.notificationPreference?.emailReminder ?? true,
      }));
  },
  async claimAndAdvanceReminder({
    id,
    expectedNextRunAt,
    expectedLastNotifiedAt,
    newNextRunAt,
    notifiedAt,
  }) {
    const updated = await prisma.worshipReminder.updateMany({
      where: {
        id,
        isActive: true,
        nextRunAt: expectedNextRunAt,
        lastNotifiedAt: expectedLastNotifiedAt,
      },
      data: {
        nextRunAt: newNextRunAt,
        lastNotifiedAt: notifiedAt,
      },
    });
    return updated.count === 1;
  },
  createInAppNotification: (args) => prisma.notification.create(args),
  async isEmailOptedOut(email) {
    const count = await prisma.notificationOptOut.count({
      where: { email: email.toLowerCase() },
    });
    return count > 0;
  },
};

export function buildReminderActionPath(reminder: {
  type: WorshipReminderType;
  programId: string | null;
  suggestedAmount: string | null;
}): string {
  if (reminder.type === WorshipReminderType.ZAKAT_HAUL) {
    return "/zakat?tab=maal";
  }
  if (!reminder.programId) {
    return "/program";
  }
  const amountNum = reminder.suggestedAmount
    ? Math.round(Number(reminder.suggestedAmount))
    : 0;
  if (Number.isFinite(amountNum) && amountNum > 0) {
    return `/donasi/${encodeURIComponent(reminder.programId)}?amount=${amountNum}`;
  }
  return `/donasi/${encodeURIComponent(reminder.programId)}`;
}

export interface ProcessDueRemindersSummary {
  checked: number;
  notified: number;
  skipped: number;
  errors: number;
}

export async function processDueWorshipReminders(
  options: { limit?: number } = {},
  deps: {
    repo?: ProcessDueRemindersRepository;
    emailProvider?: EmailProvider;
    now?: () => Date;
  } = {},
): Promise<ProcessDueRemindersSummary> {
  const repo = deps.repo ?? prismaRepo;
  const emailProvider = deps.emailProvider ?? getEmailProvider();
  const now = (deps.now ?? (() => new Date()))();
  const limit = Math.max(1, Math.min(200, options.limit ?? 100));
  const todayKey = formatJakartaDateInput(now);

  const dueList = await repo.findDueReminders(now, limit);
  const summary: ProcessDueRemindersSummary = {
    checked: dueList.length,
    notified: 0,
    skipped: 0,
    errors: 0,
  };

  for (const item of dueList) {
    if (
      item.lastNotifiedAt &&
      formatJakartaDateInput(item.lastNotifiedAt) === todayKey
    ) {
      summary.skipped += 1;
      continue;
    }

    const dedupeKey = `worship_reminder:${item.id}:${todayKey}`;
    const dispatchClaimed = await repo.claimDispatch({
      dedupeKey,
      channel: "REMINDER",
      eventType: "WORSHIP_REMINDER",
      recipient: item.userId,
      status: "SENT",
    });
    if (!dispatchClaimed) {
      summary.skipped += 1;
      continue;
    }

    const newNextRunAt = advanceReminderNextRunAt(
      item.frequency,
      item.nextRunAt,
      now,
    );
    const claimed = await repo.claimAndAdvanceReminder({
      id: item.id,
      expectedNextRunAt: item.nextRunAt,
      expectedLastNotifiedAt: item.lastNotifiedAt,
      newNextRunAt,
      notifiedAt: now,
    });
    if (!claimed) {
      summary.skipped += 1;
      continue;
    }

    const actionPath = buildReminderActionPath(item);
    const fullUrl = `${getNotificationBaseUrl()}${actionPath}`;
    const isHaul = item.type === WorshipReminderType.ZAKAT_HAUL;
    const title =
      item.title ||
      (isHaul ? "Pengingat Haul Zakat Maal" : "Pengingat Sedekah Rutin");
    const amountLabel = item.suggestedAmount
      ? ` sebesar ${formatRupiah(item.suggestedAmount)}`
      : "";
    const targetLabel = item.programTitle
      ? ` untuk ${item.programTitle}`
      : "";
    const body = isHaul
      ? "Saatnya mengecek kembali harta zakat maal Anda yang telah mencapai haul 1 tahun Hijriah."
      : `Waktunya menunaikan sedekah rutin${targetLabel}${amountLabel}. Tidak ada auto-debit; ketuk untuk melanjutkan konfirmasi donasi.`;

    try {
      await createNotification(
        { notification: { create: repo.createInAppNotification } },
        {
          userId: item.userId,
          type: "WORSHIP_REMINDER",
          category: NotificationCategory.REMINDER,
          title,
          body,
          actionUrl: actionPath,
        },
      );

      if (item.userEmail && item.emailReminderEnabled) {
        const optedOut = repo.isEmailOptedOut
          ? await repo.isEmailOptedOut(item.userEmail)
          : false;
        if (!optedOut) {
          await emailProvider.send({
            to: item.userEmail,
            subject: title,
            text: `${body}\n\nLanjutkan di sini:\n${fullUrl}`,
            html: `<p>${body}</p><p><a href="${fullUrl}">Lanjutkan sekarang</a></p>`,
          });
        }
      }

      summary.notified += 1;
    } catch (err) {
      summary.errors += 1;
      await repo.updateDispatchStatus?.(dedupeKey, "FAILED");
      worshipReminderLogger.warn("Gagal mengirim pengingat ibadah", {
        meta: {
          reminderId: item.id,
          error: err instanceof Error ? err.message : "unknown",
        },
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

export async function handleCronWorshipRemindersRequest(
  request: Request,
  deps: {
    cronSecret?: string;
    runJob?: () => Promise<ProcessDueRemindersSummary>;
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
    const summary = await (deps.runJob ?? (() => processDueWorshipReminders()))();
    return NextResponse.json(
      { ok: true, summary },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal menjalankan job pengingat ibadah." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
