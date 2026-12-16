import { Role, VerificationDocumentType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getOrganizerOperationalAlerts,
  type OrganizerAlertsRepository,
} from "@/features/organizers/services/get-organizer-alerts";
import {
  requestOrganizerDocumentRenewal,
  updateVerificationDocumentExpiry,
  type DocumentExpiryRepository,
} from "@/features/organizers/services/review-organizer";

const NOW = new Date("2026-12-16T07:00:00.000Z"); // 14:00 WIB
const DAY_MS = 24 * 60 * 60 * 1000;

const ADMIN_USER = {
  id: "admin-1",
  role: Role.ADMIN,
  name: "Admin",
  email: "admin@test.com",
};
const ORG_USER = {
  id: "user-1",
  role: Role.ORGANIZER,
  name: "Org",
  email: "org@test.com",
};

describe("Organizer operational alerts & document expiry", () => {
  it("detects deadline <= 7 days, overdue withdrawal > 14 days without update/LPJ, and document expiry <= 30 days", async () => {
    const repo: OrganizerAlertsRepository = {
      fetchAlertsData: async () => ({
        activeProgramsWithEndDate: [
          {
            id: "prog-soon",
            title: "Bantuan Banjir",
            endDate: new Date(NOW.getTime() + 4 * DAY_MS),
            latestUpdateAt: null,
          },
          {
            id: "prog-later",
            title: "Beasiswa Santri",
            endDate: new Date(NOW.getTime() + 20 * DAY_MS),
            latestUpdateAt: new Date(NOW.getTime() - 2 * DAY_MS),
          },
        ],
        paidWithdrawals: [
          {
            id: "wd-overdue",
            programId: "prog-soon",
            programTitle: "Bantuan Banjir",
            paidAt: new Date(NOW.getTime() - 16 * DAY_MS),
            hasSubmittedOrApprovedLpj: false,
          },
          {
            id: "wd-covered-by-update",
            programId: "prog-later",
            programTitle: "Beasiswa Santri",
            paidAt: new Date(NOW.getTime() - 20 * DAY_MS),
            hasSubmittedOrApprovedLpj: false,
          },
          {
            id: "wd-covered-by-lpj",
            programId: "prog-soon",
            programTitle: "Bantuan Banjir",
            paidAt: new Date(NOW.getTime() - 25 * DAY_MS),
            hasSubmittedOrApprovedLpj: true,
          },
          {
            id: "wd-completed-prog-updated",
            programId: "prog-completed-no-end",
            programTitle: "Sumur Bor Selesai",
            paidAt: new Date(NOW.getTime() - 22 * DAY_MS),
            hasSubmittedOrApprovedLpj: false,
            latestProgramUpdateAt: new Date(NOW.getTime() - 5 * DAY_MS),
          },
        ],
        documentsWithExpiry: [
          {
            id: "doc-expired",
            docType: VerificationDocumentType.LEGAL_DOC,
            expiresAt: new Date(NOW.getTime() - 2 * DAY_MS),
          },
          {
            id: "doc-expiring",
            docType: VerificationDocumentType.ID_CARD,
            expiresAt: new Date(NOW.getTime() + 15 * DAY_MS),
          },
          {
            id: "doc-ok",
            docType: VerificationDocumentType.SUPPORTING,
            expiresAt: new Date(NOW.getTime() + 90 * DAY_MS),
          },
        ],
      }),
    };

    const alerts = await getOrganizerOperationalAlerts("org-1", {
      repo,
      now: () => NOW,
    });

    expect(alerts.map((a) => a.id)).toEqual([
      "doc-expiry-doc-expired",
      "program-deadline-prog-soon",
      "wd-overdue-wd-overdue",
      "doc-expiry-doc-expiring",
    ]);
    expect(alerts[0]?.severity).toBe("danger");
    expect(alerts[1]?.kind).toBe("PROGRAM_DEADLINE");
    expect(alerts[2]?.kind).toBe("WITHDRAWAL_REPORT_OVERDUE");
    expect(alerts[3]?.description).toContain("WIB");
  });

  it("allows ADMIN only to set document expiry and send renewal notification", async () => {
    const updateDocumentExpiryInTx = vi.fn().mockResolvedValue(undefined);
    const sendRenewalNotificationInTx = vi.fn().mockResolvedValue(undefined);
    const docRepo: DocumentExpiryRepository = {
      findDocument: async () => ({
        id: "doc-1",
        organizerId: "org-1",
        docType: VerificationDocumentType.LEGAL_DOC,
        expiresAt: new Date("2026-12-31T16:59:59.999Z"),
      }),
      updateDocumentExpiryInTx,
      findOrganizerForRenewal: async () => ({
        id: "org-1",
        userId: "user-1",
        name: "Yayasan Amanah",
      }),
      sendRenewalNotificationInTx,
    };

    const forbidden = await updateVerificationDocumentExpiry(
      ORG_USER,
      { documentId: "doc-1", expiresAt: "2027-06-30" },
      {},
      { repo: docRepo },
    );
    expect(forbidden).toMatchObject({ ok: false, statusCode: 403 });

    const updated = await updateVerificationDocumentExpiry(
      ADMIN_USER,
      { documentId: "doc-1", expiresAt: "2027-06-30" },
      { ip: "127.0.0.1" },
      { repo: docRepo },
    );
    expect(updated.ok).toBe(true);
    expect(updateDocumentExpiryInTx).toHaveBeenCalledTimes(1);

    const renewalForbidden = await requestOrganizerDocumentRenewal(
      ORG_USER,
      { organizerId: "org-1", note: "Mohon perbarui akta lembaga Anda segera." },
      {},
      { repo: docRepo },
    );
    expect(renewalForbidden).toMatchObject({ ok: false, statusCode: 403 });

    const renewalSent = await requestOrganizerDocumentRenewal(
      ADMIN_USER,
      {
        organizerId: "org-1",
        documentId: "doc-1",
        note: "Mohon perbarui akta lembaga Anda sebelum berakhir.",
      },
      {},
      { repo: docRepo },
    );
    expect(renewalSent).toEqual({ ok: true });
    expect(sendRenewalNotificationInTx.mock.calls[0]?.[0]?.note).toContain("WIB");
  });
});
