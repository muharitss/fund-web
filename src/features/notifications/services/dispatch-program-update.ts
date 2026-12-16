import "server-only";
import { DonationStatus, NotificationCategory } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider, type EmailProvider } from "@/lib/email";
import { createLogger } from "@/lib/logger";
import {
  getNotificationBaseUrl,
  hashRecipientIdentifier,
  maskEmailForLog,
  prismaDispatchLogStore,
  type DispatchLogStore,
} from "./dispatch-helpers";
import { createNotification, type NotificationWriter } from "./notifications";
import { buildProgramUpdateUnsubscribeUrl } from "./unsubscribe-token";

const updateNotifyLogger = createLogger("notifications/program-update");

export interface ProgramBroadcastInput {
  kind: "PROGRAM_UPDATE" | "DISTRIBUTION_REPORT";
  referenceId: string;
  programId: string;
  headline: string;
}

export interface ProgramUpdateDonorRecipient {
  userId: string | null;
  email: string | null;
  emailProgramUpdate: boolean;
}

export interface ProgramUpdateBroadcastRepository extends DispatchLogStore {
  findProgramInfo(
    programId: string,
  ): Promise<{ id: string; slug: string; title: string } | null>;
  listPaidProgramDonors(programId: string): Promise<ProgramUpdateDonorRecipient[]>;
  isEmailOptedOut(email: string): Promise<boolean>;
  createInAppNotification: NotificationWriter["notification"]["create"];
}

const prismaRepo: ProgramUpdateBroadcastRepository = {
  ...prismaDispatchLogStore,
  findProgramInfo: (programId) =>
    prisma.program.findUnique({
      where: { id: programId },
      select: { id: true, slug: true, title: true },
    }),
  async listPaidProgramDonors(programId) {
    const rows = await prisma.donation.findMany({
      where: { programId, status: DonationStatus.PAID },
      select: {
        userId: true,
        donorEmail: true,
        user: {
          select: {
            email: true,
            notificationPreference: {
              select: { emailProgramUpdate: true },
            },
          },
        },
      },
    });

    return rows.map((row) => ({
      userId: row.userId,
      email: (row.donorEmail ?? row.user?.email ?? null)?.trim().toLowerCase() ?? null,
      emailProgramUpdate:
        row.user?.notificationPreference?.emailProgramUpdate ?? true,
    }));
  },
  async isEmailOptedOut(email) {
    const found = await prisma.notificationOptOut.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true },
    });
    return Boolean(found);
  },
  createInAppNotification: (args) => prisma.notification.create(args),
};

export async function dispatchProgramUpdateNotifications(
  input: ProgramBroadcastInput,
  deps: {
    repo?: ProgramUpdateBroadcastRepository;
    emailProvider?: EmailProvider;
    buildUnsubscribeUrl?: (email: string) => string;
  } = {},
): Promise<{ inAppCount: number; emailCount: number }> {
  const repo = deps.repo ?? prismaRepo;
  const program = await repo.findProgramInfo(input.programId);
  if (!program) return { inAppCount: 0, emailCount: 0 };

  const donors = await repo.listPaidProgramDonors(program.id);
  const uniqueUserIds = new Set<string>();
  const emailTargets = new Map<string, boolean>();

  for (const donor of donors) {
    if (donor.userId) uniqueUserIds.add(donor.userId);
    if (donor.email) {
      const normalized = donor.email.trim().toLowerCase();
      const prev = emailTargets.get(normalized);
      // Jika user eksplisit menonaktifkan emailProgramUpdate, jangan kirim.
      emailTargets.set(
        normalized,
        prev === undefined ? donor.emailProgramUpdate : prev && donor.emailProgramUpdate,
      );
    }
  }

  const isDistribution = input.kind === "DISTRIBUTION_REPORT";
  const title = isDistribution
    ? `Laporan Penyaluran: ${program.title}`
    : `Kabar Terbaru: ${program.title}`;
  const body = isDistribution
    ? `Laporan penyaluran dana "${input.headline}" untuk program ${program.title} telah dipublikasikan.`
    : `Terdapat kabar terbaru "${input.headline}" pada program yang Anda dukung.`;
  const actionUrl = `/program/${program.slug}`;
  const fullProgramUrl = `${getNotificationBaseUrl()}${actionUrl}`;

  let inAppCount = 0;
  for (const userId of uniqueUserIds) {
    const dedupeKey = `${input.kind}:${input.referenceId}:in_app:${userId}`;
    const claimed = await repo.claimDispatch({
      dedupeKey,
      channel: "IN_APP",
      eventType: input.kind,
      recipient: userId,
      status: "SENT",
    });
    if (!claimed) continue;

    try {
      await createNotification(
        { notification: { create: repo.createInAppNotification } },
        {
          userId,
          type: input.kind,
          category: NotificationCategory.PROGRAM_UPDATE,
          title,
          body,
          actionUrl,
        },
      );
      inAppCount += 1;
    } catch (err) {
      await repo.updateDispatchStatus?.(dedupeKey, "FAILED");
      updateNotifyLogger.warn("Gagal membuat notifikasi in-app kabar program", {
        meta: { error: err instanceof Error ? err.message : "unknown" },
      });
    }
  }

  let emailCount = 0;
  const emailProvider = deps.emailProvider ?? getEmailProvider();
  const buildUnsub = deps.buildUnsubscribeUrl ?? buildProgramUpdateUnsubscribeUrl;

  for (const [email, allowPreference] of emailTargets.entries()) {
    if (!allowPreference) continue;
    if (await repo.isEmailOptedOut(email)) continue;

    const emailHash = hashRecipientIdentifier(email);
    const dedupeKey = `${input.kind}:${input.referenceId}:email:${emailHash}`;
    const claimed = await repo.claimDispatch({
      dedupeKey,
      channel: "EMAIL",
      eventType: input.kind,
      recipient: maskEmailForLog(email),
      status: "SENT",
    });
    if (!claimed) continue;

    try {
      const unsubscribeUrl = buildUnsub(email);
      await emailProvider.send({
        to: email,
        subject: title,
        text: `${body}\n\nBaca selengkapnya:\n${fullProgramUrl}\n\nBerhenti menerima kabar program:\n${unsubscribeUrl}`,
        html: `<p>${body}</p><p><a href="${fullProgramUrl}">Lihat perkembangan program</a></p><p style="font-size:12px;color:#64748b;">Tidak ingin menerima email kabar program? <a href="${unsubscribeUrl}">Berhenti berlangganan</a>.</p>`,
      });
      emailCount += 1;
    } catch (err) {
      await repo.updateDispatchStatus?.(dedupeKey, "FAILED");
      updateNotifyLogger.warn("Gagal mengirim email kabar program", {
        meta: {
          recipient: maskEmailForLog(email),
          error: err instanceof Error ? err.message : "unknown",
        },
      });
    }
  }

  return { inAppCount, emailCount };
}
