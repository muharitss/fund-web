import "server-only";
import {
  ProgramStatus,
  WorshipReminderFrequency,
  WorshipReminderType,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  computeInitialReminderRunAt,
  createWorshipReminderSchema,
  updateWorshipReminderSchema,
} from "@/lib/validations/reminder";

const MAX_REMINDERS_PER_USER = 20;

export interface WorshipReminderDTO {
  id: string;
  userId: string;
  type: WorshipReminderType;
  title: string | null;
  programId: string | null;
  programTitle: string | null;
  suggestedAmount: string | null;
  frequency: WorshipReminderFrequency;
  nextRunAt: Date;
  isActive: boolean;
  lastNotifiedAt: Date | null;
  createdAt: Date;
}

export interface ManageRemindersRepository {
  countByUser(userId: string): Promise<number>;
  listByUser(userId: string): Promise<WorshipReminderDTO[]>;
  findByIdForUser(id: string, userId: string): Promise<WorshipReminderDTO | null>;
  isActiveProgram(programId: string): Promise<boolean>;
  create(input: {
    userId: string;
    type: WorshipReminderType;
    title: string | null;
    programId: string | null;
    suggestedAmount: number | null;
    frequency: WorshipReminderFrequency;
    nextRunAt: Date;
  }): Promise<WorshipReminderDTO>;
  updateForUser(
    id: string,
    userId: string,
    data: Partial<{
      title: string | null;
      programId: string | null;
      suggestedAmount: number | null;
      frequency: WorshipReminderFrequency;
      isActive: boolean;
      nextRunAt: Date;
    }>,
  ): Promise<WorshipReminderDTO | null>;
  deleteForUser(id: string, userId: string): Promise<boolean>;
}

const REMINDER_SELECT = {
  id: true,
  userId: true,
  type: true,
  title: true,
  programId: true,
  suggestedAmount: true,
  frequency: true,
  nextRunAt: true,
  isActive: true,
  lastNotifiedAt: true,
  createdAt: true,
  program: { select: { title: true } },
} as const;

function mapRow(row: {
  id: string;
  userId: string;
  type: WorshipReminderType;
  title: string | null;
  programId: string | null;
  suggestedAmount: { toString(): string } | null;
  frequency: WorshipReminderFrequency;
  nextRunAt: Date;
  isActive: boolean;
  lastNotifiedAt: Date | null;
  createdAt: Date;
  program: { title: string } | null;
}): WorshipReminderDTO {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    title: row.title,
    programId: row.programId,
    programTitle: row.program?.title ?? null,
    suggestedAmount: row.suggestedAmount?.toString() ?? null,
    frequency: row.frequency,
    nextRunAt: row.nextRunAt,
    isActive: row.isActive,
    lastNotifiedAt: row.lastNotifiedAt,
    createdAt: row.createdAt,
  };
}

const prismaRepo: ManageRemindersRepository = {
  countByUser: (userId) =>
    prisma.worshipReminder.count({ where: { userId } }),
  listByUser: async (userId) => {
    const rows = await prisma.worshipReminder.findMany({
      where: { userId },
      orderBy: [{ isActive: "desc" }, { nextRunAt: "asc" }],
      select: REMINDER_SELECT,
    });
    return rows.map(mapRow);
  },
  findByIdForUser: async (id, userId) => {
    const row = await prisma.worshipReminder.findFirst({
      where: { id, userId },
      select: REMINDER_SELECT,
    });
    return row ? mapRow(row) : null;
  },
  isActiveProgram: async (programId) => {
    const count = await prisma.program.count({
      where: { id: programId, status: ProgramStatus.ACTIVE },
    });
    return count > 0;
  },
  create: async (input) => {
    const row = await prisma.worshipReminder.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        programId: input.programId,
        suggestedAmount: input.suggestedAmount,
        frequency: input.frequency,
        nextRunAt: input.nextRunAt,
        isActive: true,
      },
      select: REMINDER_SELECT,
    });
    return mapRow(row);
  },
  updateForUser: async (id, userId, data) => {
    const existing = await prisma.worshipReminder.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) return null;
    const row = await prisma.worshipReminder.update({
      where: { id },
      data,
      select: REMINDER_SELECT,
    });
    return mapRow(row);
  },
  deleteForUser: async (id, userId) => {
    const deleted = await prisma.worshipReminder.deleteMany({
      where: { id, userId },
    });
    return deleted.count > 0;
  },
};

export async function listUserWorshipReminders(
  userId: string,
  repo: ManageRemindersRepository = prismaRepo,
): Promise<WorshipReminderDTO[]> {
  return repo.listByUser(userId);
}

export async function createWorshipReminder(
  userId: string,
  rawInput: unknown,
  deps: { repo?: ManageRemindersRepository; now?: () => Date } = {},
): Promise<
  | { ok: true; reminder: WorshipReminderDTO }
  | { ok: false; statusCode: 400 | 404 | 422; message: string }
> {
  const repo = deps.repo ?? prismaRepo;
  const now = (deps.now ?? (() => new Date()))();

  const parsed = createWorshipReminderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Data pengingat tidak valid.",
    };
  }

  const count = await repo.countByUser(userId);
  if (count >= MAX_REMINDERS_PER_USER) {
    return {
      ok: false,
      statusCode: 422,
      message: `Maksimal ${MAX_REMINDERS_PER_USER} jadwal pengingat per akun.`,
    };
  }

  const programId =
    parsed.data.type === WorshipReminderType.ZAKAT_HAUL
      ? null
      : (parsed.data.programId ?? null);

  if (programId) {
    const active = await repo.isActiveProgram(programId);
    if (!active) {
      return {
        ok: false,
        statusCode: 404,
        message: "Program tujuan tidak ditemukan atau tidak aktif.",
      };
    }
  }

  const nextRunAt =
    parsed.data.nextRunAt && parsed.data.nextRunAt > now
      ? parsed.data.nextRunAt
      : computeInitialReminderRunAt(parsed.data.frequency, now);

  const reminder = await repo.create({
    userId,
    type: parsed.data.type,
    title: parsed.data.title ?? null,
    programId,
    suggestedAmount: parsed.data.suggestedAmount ?? null,
    frequency: parsed.data.frequency,
    nextRunAt,
  });

  return { ok: true, reminder };
}

export async function updateWorshipReminder(
  userId: string,
  reminderId: string,
  rawInput: unknown,
  deps: { repo?: ManageRemindersRepository; now?: () => Date } = {},
): Promise<
  | { ok: true; reminder: WorshipReminderDTO }
  | { ok: false; statusCode: 400 | 404; message: string }
> {
  const repo = deps.repo ?? prismaRepo;
  const now = (deps.now ?? (() => new Date()))();

  const parsed = updateWorshipReminderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Perubahan pengingat tidak valid.",
    };
  }

  const existing = await repo.findByIdForUser(reminderId, userId);
  if (!existing) {
    return {
      ok: false,
      statusCode: 404,
      message: "Jadwal pengingat tidak ditemukan.",
    };
  }

  if (
    existing.type === WorshipReminderType.ZAKAT_HAUL &&
    parsed.data.frequency &&
    parsed.data.frequency !== WorshipReminderFrequency.YEARLY
  ) {
    return {
      ok: false,
      statusCode: 400,
      message: "Pengingat haul zakat harus menggunakan frekuensi tahunan (YEARLY).",
    };
  }

  let programId = parsed.data.programId;
  if (existing.type === WorshipReminderType.ZAKAT_HAUL) {
    programId = null;
  } else if (programId) {
    const active = await repo.isActiveProgram(programId);
    if (!active) {
      return {
        ok: false,
        statusCode: 404,
        message: "Program tujuan tidak ditemukan atau tidak aktif.",
      };
    }
  }

  const nextFrequency = parsed.data.frequency ?? existing.frequency;
  const nextRunAt =
    parsed.data.nextRunAt && parsed.data.nextRunAt > now
      ? parsed.data.nextRunAt
      : parsed.data.frequency && parsed.data.frequency !== existing.frequency
        ? computeInitialReminderRunAt(nextFrequency, now)
        : undefined;

  const updated = await repo.updateForUser(reminderId, userId, {
    ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
    ...(programId !== undefined ? { programId } : {}),
    ...(parsed.data.suggestedAmount !== undefined
      ? { suggestedAmount: parsed.data.suggestedAmount }
      : {}),
    ...(parsed.data.frequency !== undefined
      ? { frequency: parsed.data.frequency }
      : {}),
    ...(parsed.data.isActive !== undefined
      ? { isActive: parsed.data.isActive }
      : {}),
    ...(nextRunAt !== undefined ? { nextRunAt } : {}),
  });

  if (!updated) {
    return {
      ok: false,
      statusCode: 404,
      message: "Jadwal pengingat tidak ditemukan.",
    };
  }

  return { ok: true, reminder: updated };
}

export async function deleteWorshipReminder(
  userId: string,
  reminderId: string,
  repo: ManageRemindersRepository = prismaRepo,
): Promise<{ ok: true } | { ok: false; statusCode: 404; message: string }> {
  const deleted = await repo.deleteForUser(reminderId, userId);
  if (!deleted) {
    return {
      ok: false,
      statusCode: 404,
      message: "Jadwal pengingat tidak ditemukan.",
    };
  }
  return { ok: true };
}
