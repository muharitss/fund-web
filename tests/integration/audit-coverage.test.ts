import { AuditActorType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import {
  writeAuditLog,
  type AuditLogWriter,
} from "@/features/audit/services/write-audit-log";

describe("Audit log coverage & automatic redaction", () => {
  it("contains all required Phase 1-7 audit action constants", () => {
    const expectedActions = [
      "USER_PASSWORD_CHANGED",
      "USER_ROLE_CHANGED",
      "USER_ACTIVATED",
      "USER_DEACTIVATED",
      "PROGRAM_APPROVED",
      "PROGRAM_REJECTED",
      "PROGRAM_ACTIVATED",
      "PROGRAM_SUSPENDED",
      "PAYMENT_STATUS_CHANGED",
      "PAYMENT_RECONCILED_BY_ADMIN",
      "ADMIN_DATA_EXPORTED",
      "LEDGER_ADJUSTMENT_CREATED",
      "LEDGER_REFUND_RECORDED",
      "ZAKAT_CONFIG_ACTIVATED",
      "ORGANIZER_VERIFICATION_APPROVED",
      "ORGANIZER_DOCUMENT_ACCESSED",
      "FUNDRAISER_APPROVED",
      "WITHDRAWAL_REQUESTED",
      "WITHDRAWAL_APPROVED",
      "WITHDRAWAL_MARKED_PAID",
      "WITHDRAWAL_PROOF_ACCESSED",
      "DISTRIBUTION_CREATED",
      "DISTRIBUTION_REPORT_PUBLISHED",
      "ARTICLE_PUBLISHED",
      "ARTICLE_ARCHIVED",
      "PRAYER_MODERATED",
      "PRAYER_BULK_MODERATED",
      "AI_KNOWLEDGE_PUBLISHED",
      "SITE_SETTINGS_UPDATED",
    ] as const;

    const values = new Set<string>(Object.values(AUDIT_ACTIONS));
    for (const action of expectedActions) {
      expect(values.has(action)).toBe(true);
    }
  });

  it("automatically redacts sensitive keys inside writeAuditLog", async () => {
    const create = vi.fn().mockResolvedValue({ id: "audit-1" });
    const client: AuditLogWriter = { auditLog: { create } };

    await writeAuditLog(client, {
      actorId: "admin-1",
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.WITHDRAWAL_REQUESTED,
      entityType: "Withdrawal",
      entityId: "wd-1",
      after: {
        accountNumber: "7123456789",
        adminPassword: "secret",
        snapToken: "tok-123",
        amount: "500000",
      },
    });

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: AUDIT_ACTIONS.WITHDRAWAL_REQUESTED,
        after: {
          accountNumber: "•••• 6789",
          adminPassword: "[REDACTED]",
          snapToken: "[REDACTED]",
          amount: "500000",
        },
      }),
    });
  });
});
