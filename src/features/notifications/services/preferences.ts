import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";

export const notificationPreferenceSchema = z
  .object({
    emailReceipt: z.boolean(),
    emailProgramUpdate: z.boolean(),
    emailReminder: z.boolean(),
    whatsappOptIn: z.boolean(),
  })
  .strict();

export type NotificationPreferenceDTO = z.infer<
  typeof notificationPreferenceSchema
>;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferenceDTO = {
  emailReceipt: true,
  emailProgramUpdate: true,
  emailReminder: true,
  whatsappOptIn: false,
};

export interface NotificationPreferenceRepository {
  findByUserId(userId: string): Promise<NotificationPreferenceDTO | null>;
  upsertForUser(
    userId: string,
    data: NotificationPreferenceDTO,
  ): Promise<NotificationPreferenceDTO>;
}

const prismaRepo: NotificationPreferenceRepository = {
  findByUserId: (userId) =>
    prisma.notificationPreference.findUnique({
      where: { userId },
      select: {
        emailReceipt: true,
        emailProgramUpdate: true,
        emailReminder: true,
        whatsappOptIn: true,
      },
    }),
  upsertForUser: (userId, data) =>
    prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
      select: {
        emailReceipt: true,
        emailProgramUpdate: true,
        emailReminder: true,
        whatsappOptIn: true,
      },
    }),
};

export async function getNotificationPreferences(
  userId: string,
  repo: NotificationPreferenceRepository = prismaRepo,
): Promise<NotificationPreferenceDTO> {
  const existing = await repo.findByUserId(userId);
  return existing ?? { ...DEFAULT_NOTIFICATION_PREFERENCES };
}

export async function updateNotificationPreferences(
  userId: string,
  rawInput: unknown,
  repo: NotificationPreferenceRepository = prismaRepo,
): Promise<
  | { ok: true; preferences: NotificationPreferenceDTO }
  | { ok: false; statusCode: 400; message: string }
> {
  const parsed = notificationPreferenceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: "Format preferensi notifikasi tidak valid.",
    };
  }
  const saved = await repo.upsertForUser(userId, parsed.data);
  return { ok: true, preferences: saved };
}
