import { WorshipReminderFrequency, WorshipReminderType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createWorshipReminder,
  deleteWorshipReminder,
  updateWorshipReminder,
  type ManageRemindersRepository,
  type WorshipReminderDTO,
} from "@/features/reminders/services/manage-reminders";
import {
  buildReminderActionPath,
  handleCronWorshipRemindersRequest,
  processDueWorshipReminders,
  type DueWorshipReminder,
} from "@/features/reminders/services/process-due-reminders";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("worship reminders & cron idempotency", () => {
  it("enforces user ownership on update and delete", async () => {
    const store: WorshipReminderDTO[] = [];
    const repo: ManageRemindersRepository = {
      countByUser: async (uid) => store.filter((r) => r.userId === uid).length,
      listByUser: async (uid) => store.filter((r) => r.userId === uid),
      findByIdForUser: async (id, uid) =>
        store.find((r) => r.id === id && r.userId === uid) ?? null,
      isActiveProgram: async (pid) => pid === "prog_1",
      create: async (input) => {
        const row: WorshipReminderDTO = {
          id: `rem_${store.length + 1}`,
          userId: input.userId,
          type: input.type,
          title: input.title,
          programId: input.programId,
          programTitle: input.programId ? "Program Kebaikan" : null,
          suggestedAmount:
            input.suggestedAmount !== null ? String(input.suggestedAmount) : null,
          frequency: input.frequency,
          nextRunAt: input.nextRunAt,
          isActive: true,
          lastNotifiedAt: null,
          createdAt: new Date("2026-12-16T00:00:00Z"),
        };
        store.push(row);
        return row;
      },
      updateForUser: async (id, uid, data) => {
        const idx = store.findIndex((r) => r.id === id && r.userId === uid);
        if (idx === -1) return null;
        const curr = store[idx]!;
        const updated: WorshipReminderDTO = {
          ...curr,
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
          ...(data.suggestedAmount !== undefined
            ? {
                suggestedAmount:
                  data.suggestedAmount !== null
                    ? String(data.suggestedAmount)
                    : null,
              }
            : {}),
        };
        store[idx] = updated;
        return updated;
      },
      deleteForUser: async (id, uid) => {
        const idx = store.findIndex((r) => r.id === id && r.userId === uid);
        if (idx === -1) return false;
        store.splice(idx, 1);
        return true;
      },
    };

    const created = await createWorshipReminder(
      "user_1",
      {
        type: WorshipReminderType.SEDEKAH_ROUTINE,
        title: "Jumat Berkah",
        programId: "prog_1",
        suggestedAmount: 50000,
        frequency: WorshipReminderFrequency.WEEKLY_FRIDAY,
      },
      { repo },
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // User lain tidak boleh mengubah/menghapus
    const otherUpdate = await updateWorshipReminder(
      "user_2",
      created.reminder.id,
      { isActive: false },
      { repo },
    );
    expect(otherUpdate.ok).toBe(false);
    if (!otherUpdate.ok) expect(otherUpdate.statusCode).toBe(404);

    const otherDelete = await deleteWorshipReminder(
      "user_2",
      created.reminder.id,
      repo,
    );
    expect(otherDelete.ok).toBe(false);

    const ownerPause = await updateWorshipReminder(
      "user_1",
      created.reminder.id,
      { isActive: false },
      { repo },
    );
    expect(ownerPause.ok).toBe(true);
    if (ownerPause.ok) expect(ownerPause.reminder.isActive).toBe(false);
  });

  it("processes due reminders idempotently and advances nextRunAt without duplicate same-day sends", async () => {
    const now = new Date("2026-12-18T00:00:00.000Z"); // 07:00 WIB Jumat
    const reminders: DueWorshipReminder[] = [
      {
        id: "rem_1",
        userId: "user_1",
        type: WorshipReminderType.SEDEKAH_ROUTINE,
        title: "Sedekah Jumat",
        programId: "prog_1",
        programTitle: "Sedekah Pangan",
        suggestedAmount: "25000.00",
        frequency: WorshipReminderFrequency.WEEKLY_FRIDAY,
        nextRunAt: new Date("2026-12-17T23:00:00.000Z"),
        lastNotifiedAt: null,
        userEmail: "user1@example.com",
        userName: "Ahmad",
        emailReminderEnabled: true,
      },
    ];

    const claimedKeys = new Set<string>();
    const createdNotifs: Array<{ actionUrl?: string | null; title: string }> = [];
    const sentEmails: Array<{ to: string }> = [];

    const repo = {
      claimDispatch: async ({ dedupeKey }: { dedupeKey: string }) => {
        if (claimedKeys.has(dedupeKey)) return false;
        claimedKeys.add(dedupeKey);
        return true;
      },
      findDueReminders: async (checkNow: Date) =>
        reminders.filter((r) => r.nextRunAt <= checkNow),
      claimAndAdvanceReminder: async (input: {
        id: string;
        expectedNextRunAt: Date;
        newNextRunAt: Date;
        notifiedAt: Date;
      }) => {
        const target = reminders.find(
          (r) =>
            r.id === input.id &&
            r.nextRunAt.getTime() === input.expectedNextRunAt.getTime(),
        );
        if (!target) return false;
        target.nextRunAt = input.newNextRunAt;
        target.lastNotifiedAt = input.notifiedAt;
        return true;
      },
      createInAppNotification: async (args: {
        data: { actionUrl?: string | null; title: string };
      }) => {
        createdNotifs.push(args.data);
        return { id: "notif_1" };
      },
    };

    const emailProvider = {
      name: "mock",
      send: async (msg: { to: string }) => {
        sentEmails.push({ to: msg.to });
      },
    };

    const firstRun = await processDueWorshipReminders(
      {},
      { repo, emailProvider, now: () => now },
    );
    expect(firstRun).toEqual({ checked: 1, notified: 1, skipped: 0, errors: 0 });
    expect(createdNotifs[0]?.actionUrl).toBe("/donasi/prog_1?amount=25000");
    expect(sentEmails).toHaveLength(1);
    expect(reminders[0]!.nextRunAt.getTime()).toBeGreaterThan(now.getTime());

    // Jalankan ulang di hari yang sama -> tidak ada duplikasi
    const secondRun = await processDueWorshipReminders(
      {},
      { repo, emailProvider, now: () => now },
    );
    expect(secondRun).toEqual({ checked: 0, notified: 0, skipped: 0, errors: 0 });
    expect(sentEmails).toHaveLength(1);
    expect(
      buildReminderActionPath({
        type: WorshipReminderType.ZAKAT_HAUL,
        programId: null,
        suggestedAmount: null,
      }),
    ).toBe("/zakat?tab=maal");
  });

  it("requires valid CRON_SECRET bearer token on cron endpoint", async () => {
    const unauth = await handleCronWorshipRemindersRequest(
      new Request("http://localhost/api/cron/reminders", { method: "POST" }),
      { cronSecret: "secret-123" },
    );
    expect(unauth.status).toBe(401);

    const authed = await handleCronWorshipRemindersRequest(
      new Request("http://localhost/api/cron/reminders", {
        method: "POST",
        headers: { Authorization: "Bearer secret-123" },
      }),
      {
        cronSecret: "secret-123",
        runJob: async () => ({ checked: 2, notified: 2, skipped: 0, errors: 0 }),
      },
    );
    expect(authed.status).toBe(200);
  });
});
