import {
  DonationStatus,
  NotificationCategory,
  ProgramCategoryType,
  WebhookEventResult,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  handleCronPendingRemindersRequest,
  runPendingPaymentReminders,
  type PendingRemindersRepository,
} from "@/features/notifications/jobs/pending-reminders";
import {
  dispatchProgramUpdateNotifications,
  type ProgramUpdateBroadcastRepository,
} from "@/features/notifications/services/dispatch-program-update";
import {
  dispatchTransactionReceipt,
  type TransactionReceiptRepository,
} from "@/features/notifications/services/dispatch-transaction-receipt";
import { processUnsubscribeToken } from "@/features/notifications/services/unsubscribe-token";
import {
  processPaymentEvent,
  type PaymentEventRepository,
} from "@/features/payments/services/process-payment-event";
import type { EmailProvider, SendEmailInput } from "@/lib/email";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function createMemoryDispatchStore() {
  const keys = new Set<string>();
  return {
    keys,
    async claimDispatch(input: { dedupeKey: string }) {
      if (keys.has(input.dedupeKey)) return false;
      keys.add(input.dedupeKey);
      return true;
    },
    async updateDispatchStatus() {},
  };
}

describe("transactional notifications & program update broadcast", () => {
  it("dispatches PAID receipt once (idempotent) and never fails payment settlement if email provider errors", async () => {
    const dispatchStore = createMemoryDispatchStore();
    const sentEmails: SendEmailInput[] = [];
    const inAppNotifications: Array<{ userId: string; title: string }> = [];

    const receiptRepo: TransactionReceiptRepository = {
      ...dispatchStore,
      async findPaidOrder(orderId) {
        if (orderId !== "DON-20261216-ABCD123456") return null;
        return {
          kind: "DONATION",
          id: "don_1",
          orderId,
          status: DonationStatus.PAID,
          userId: "user_1",
          recipientEmail: "donor@example.org",
          recipientPhone: "081234567890",
          amount: "100000",
          label: "Beasiswa Santri",
          preference: { emailReceipt: true, whatsappOptIn: true },
        };
      },
      async createInAppNotification(args) {
        inAppNotifications.push({
          userId: args.data.userId,
          title: args.data.title,
        });
        return {};
      },
    };

    const emailProvider: EmailProvider = {
      name: "test-email",
      async send(input) {
        sentEmails.push(input);
      },
    };
    const waSent: string[] = [];

    const first = await dispatchTransactionReceipt("DON-20261216-ABCD123456", {
      repo: receiptRepo,
      emailProvider,
      whatsappProvider: {
        async sendMessage(msg) {
          waSent.push(msg.to);
          return { ok: true };
        },
      },
    });
    expect(first).toEqual({ inAppSent: true, emailSent: true, whatsappSent: true });

    // Panggilan ulang (duplikat) tidak mengirim ulang
    const second = await dispatchTransactionReceipt("DON-20261216-ABCD123456", {
      repo: receiptRepo,
      emailProvider,
      whatsappProvider: {
        async sendMessage(msg) {
          waSent.push(msg.to);
          return { ok: true };
        },
      },
    });
    expect(second).toEqual({ inAppSent: false, emailSent: false, whatsappSent: false });
    expect(sentEmails).toHaveLength(1);
    expect(inAppNotifications).toHaveLength(1);
    expect(waSent).toHaveLength(1);

    // Kegagalan provider email tidak menggagalkan processPaymentEvent PAID
    const paymentRepo: PaymentEventRepository = {
      async findEventByDedupeKey() {
        return null;
      },
      async findOrder(orderId) {
        return {
          entityType: "DONATION",
          entityId: "don_1",
          orderId,
          programId: "prog_1",
          programCategoryType: ProgramCategoryType.SEDEKAH,
          donorUserId: "user_1",
          fundraiserReferralId: null,
          amount: { toString: () => "100000.00" },
          status: DonationStatus.PENDING,
          paidAt: null,
          payment: { id: "pay_1", currency: "IDR", status: DonationStatus.PENDING },
        };
      },
      async recordWebhookEvent() {},
      async recordAnomalyAudit() {},
      async applyTransition() {
        return { applied: true };
      },
    };

    const settled = await processPaymentEvent(
      {
        orderId: "DON-20261216-ABCD123456",
        transactionStatus: "settlement",
        grossAmount: "100000.00",
        statusCode: "200",
        source: "WEBHOOK",
        rawPayload: { transaction_status: "settlement" },
      },
      {
        repo: paymentRepo,
        onPaidSettled: async () => {
          throw new Error("SMTP timeout");
        },
      },
    );
    expect(settled.outcome).toBe("PROCESSED");
    expect(settled.status).toBe(DonationStatus.PAID);
    void WebhookEventResult.PROCESSED;
  });

  it("respects emailProgramUpdate preference and signed guest unsubscribe for program updates", async () => {
    const dispatchStore = createMemoryDispatchStore();
    const sentEmails: SendEmailInput[] = [];
    const optOuts = new Set<string>();
    const inAppCategories: Array<NotificationCategory | undefined> = [];

    const repo: ProgramUpdateBroadcastRepository = {
      ...dispatchStore,
      async findProgramInfo(id) {
        return id === "prog_1"
          ? { id: "prog_1", slug: "sumur-wakaf", title: "Sumur Wakaf" }
          : null;
      },
      async listPaidProgramDonors() {
        return [
          { userId: "u_allow", email: "allow@example.org", emailProgramUpdate: true },
          { userId: "u_muted", email: "muted@example.org", emailProgramUpdate: false },
          { userId: null, email: "guest@example.org", emailProgramUpdate: true },
        ];
      },
      async isEmailOptedOut(email) {
        return optOuts.has(email.toLowerCase());
      },
      async createInAppNotification(args) {
        inAppCategories.push(args.data.category);
        return {};
      },
    };

    const res1 = await dispatchProgramUpdateNotifications(
      {
        kind: "PROGRAM_UPDATE",
        referenceId: "upd_1",
        programId: "prog_1",
        headline: "Pengeboran Tahap 1",
      },
      {
        repo,
        emailProvider: {
          name: "test-email",
          async send(input) {
            sentEmails.push(input);
          },
        },
      },
    );

    expect(res1.inAppCount).toBe(2);
    expect(res1.emailCount).toBe(2);
    expect(sentEmails.map((m) => m.to)).toEqual([
      "allow@example.org",
      "guest@example.org",
    ]);
    expect(inAppCategories).toEqual([
      NotificationCategory.PROGRAM_UPDATE,
      NotificationCategory.PROGRAM_UPDATE,
    ]);

    // Ambil token unsubscribe dari email guest dan proses tanpa login
    const guestHtml = sentEmails[1]?.text ?? "";
    const match = guestHtml.match(/token=([^\s]+)/);
    expect(match?.[1]).toBeTruthy();

    const unsub = await processUnsubscribeToken(
      decodeURIComponent(match![1]!),
      {
        async recordOptOut(email) {
          optOuts.add(email);
        },
      },
    );
    expect(unsub).toEqual({ ok: true, email: "guest@example.org" });

    // Broadcast kedua tidak lagi mengirim ke guest yang sudah unsubscribe
    const res2 = await dispatchProgramUpdateNotifications(
      {
        kind: "DISTRIBUTION_REPORT",
        referenceId: "rep_1",
        programId: "prog_1",
        headline: "Penyaluran Tahap 1",
      },
      {
        repo,
        emailProvider: {
          name: "test-email",
          async send(input) {
            sentEmails.push(input);
          },
        },
      },
    );
    expect(res2.emailCount).toBe(1);
    expect(sentEmails[2]?.to).toBe("allow@example.org");
  });

  it("sends pending reminders once per order and protects cron endpoint with CRON_SECRET", async () => {
    const unauthorized = await handleCronPendingRemindersRequest(
      new Request("http://localhost/api/cron/pending-reminders", {
        headers: { authorization: "Bearer wrong-secret" },
      }),
      { cronSecret: "super-secret-123" },
    );
    expect(unauthorized.status).toBe(401);

    const dispatchStore = createMemoryDispatchStore();
    const remindedEmails: string[] = [];
    const repo: PendingRemindersRepository = {
      ...dispatchStore,
      async findExpiringPendingOrders() {
        return [
          {
            kind: "DONATION",
            orderId: "DON-PEND-1",
            userId: "u1",
            recipientEmail: "u1@example.org",
            emailReminder: true,
            amount: "50000",
            label: "Sedekah Subuh",
            expiresAt: new Date("2026-12-16T05:00:00Z"),
          },
          {
            kind: "ZAKAT",
            orderId: "ZKT-PEND-2",
            userId: "u2",
            recipientEmail: "u2@example.org",
            emailReminder: false,
            amount: "250000",
            label: "Zakat Penghasilan",
            expiresAt: new Date("2026-12-16T05:30:00Z"),
          },
        ];
      },
      async createInAppNotification() {
        return {};
      },
    };

    const authorized = await handleCronPendingRemindersRequest(
      new Request("http://localhost/api/cron/pending-reminders", {
        headers: { authorization: "Bearer super-secret-123" },
      }),
      {
        cronSecret: "super-secret-123",
        runJob: () =>
          runPendingPaymentReminders(
            { leadHours: 2 },
            {
              repo,
              now: () => new Date("2026-12-16T04:00:00Z"),
              emailProvider: {
                name: "test-email",
                async send(msg) {
                  remindedEmails.push(msg.to);
                },
              },
            },
          ),
      },
    );
    expect(authorized.status).toBe(200);
    expect(remindedEmails).toEqual(["u1@example.org"]);

    // Run ulang: tidak ada pengingat ganda
    const rerun = await runPendingPaymentReminders(
      { leadHours: 2 },
      {
        repo,
        now: () => new Date("2026-12-16T04:05:00Z"),
        emailProvider: {
          name: "test-email",
          async send(msg) {
            remindedEmails.push(msg.to);
          },
        },
      },
    );
    expect(rerun.reminded).toBe(0);
    expect(rerun.skipped).toBe(2);
    expect(remindedEmails).toHaveLength(1);
  });
});
