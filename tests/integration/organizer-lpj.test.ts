import {
  OrganizerLPJStatus,
  Role,
  VerificationStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  approveOrganizerLpj,
  requestOrganizerLpjRevision,
  saveOrSubmitOrganizerLpj,
  type OrganizerLpjRepository,
} from "@/features/distributions/services/organizer-lpj";

const ORGANIZER_USER = {
  id: "user-org-1",
  role: Role.ORGANIZER,
  name: "Yayasan Amanah",
  email: "org@test.com",
};
const OTHER_USER = {
  id: "user-other",
  role: Role.ORGANIZER,
  name: "Lain",
  email: "other@test.com",
};
const ADMIN_USER = {
  id: "admin-1",
  role: Role.ADMIN,
  name: "Admin",
  email: "admin@test.com",
};

function makeRepo(overrides: Partial<OrganizerLpjRepository> = {}): OrganizerLpjRepository {
  return {
    findWithdrawalForLpj: async () => ({
      id: "wd-1",
      programId: "prog-1",
      organizerId: "org-1",
      amount: "1000000",
      status: WithdrawalStatus.PAID,
      organizerUserId: ORGANIZER_USER.id,
      organizerVerificationStatus: VerificationStatus.APPROVED,
    }),
    findLpjById: async () => null,
    getProgramLpjCeilingCents: async () => ({
      totalPaidWithdrawalsCents: 100_000_000n,
      usedOrPendingCents: 0n,
    }),
    upsertLpjInTx: async () => ({ id: "lpj-1" }),
    approveAndPublishInTx: async () => ({
      ok: true,
      distributionId: "dist-1",
      distributionReportId: "rep-1",
      programId: "prog-1",
      title: "LPJ Tahap 1",
    }),
    requestRevisionInTx: async () => ({ ok: true }),
    ...overrides,
  };
}

describe("Organizer LPJ Submission & Approval", () => {
  it("rejects LPJ submission when withdrawal is not owned or not PAID", async () => {
    const repo = makeRepo();
    const notOwner = await saveOrSubmitOrganizerLpj(
      OTHER_USER,
      {
        withdrawalId: "wd-1",
        title: "Laporan Penyaluran Pangan",
        realizedAmount: "500000",
        distributedAt: "2026-12-10",
        recipientDescription: "30 keluarga dhuafa wilayah timur",
        activitySummary: "Penyaluran paket sembako berlangsung tertib di balai warga.",
        evidenceUrls: ["https://res.cloudinary.com/demo/image/upload/bukti.jpg"],
      },
      [],
      {},
      { repo },
    );
    expect(notOwner).toMatchObject({ ok: false, statusCode: 403 });

    const unpaidRepo = makeRepo({
      findWithdrawalForLpj: async () => ({
        id: "wd-1",
        programId: "prog-1",
        organizerId: "org-1",
        amount: "1000000",
        status: WithdrawalStatus.APPROVED,
        organizerUserId: ORGANIZER_USER.id,
        organizerVerificationStatus: VerificationStatus.APPROVED,
      }),
    });
    const notPaid = await saveOrSubmitOrganizerLpj(
      ORGANIZER_USER,
      {
        withdrawalId: "wd-1",
        title: "Laporan Penyaluran Pangan",
        realizedAmount: "500000",
        distributedAt: "2026-12-10",
        recipientDescription: "30 keluarga dhuafa wilayah timur",
        activitySummary: "Penyaluran paket sembako berlangsung tertib di balai warga.",
        evidenceUrls: ["https://res.cloudinary.com/demo/image/upload/bukti.jpg"],
      },
      [],
      {},
      { repo: unpaidRepo },
    );
    expect(notPaid).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("enforces evidence requirement on submit, ceiling limit, and sanitizes XSS in activitySummary", async () => {
    const upsertLpjInTx = vi.fn().mockResolvedValue({ id: "lpj-1" });
    const repo = makeRepo({
      getProgramLpjCeilingCents: async () => ({
        totalPaidWithdrawalsCents: 50_000_000n, // Rp 500.000
        usedOrPendingCents: 20_000_000n, // Rp 200.000 already used
      }),
      upsertLpjInTx,
    });

    const missingEvidence = await saveOrSubmitOrganizerLpj(
      ORGANIZER_USER,
      {
        withdrawalId: "wd-1",
        title: "Laporan Tahap 1",
        realizedAmount: "300000",
        distributedAt: "2026-12-10",
        recipientDescription: "30 keluarga dhuafa wilayah timur",
        activitySummary: "Penyaluran paket sembako berlangsung tertib.",
        evidenceUrls: [],
        submitNow: true,
      },
      [],
      {},
      { repo },
    );
    expect(missingEvidence).toMatchObject({ ok: false, statusCode: 400 });

    const exceeded = await saveOrSubmitOrganizerLpj(
      ORGANIZER_USER,
      {
        withdrawalId: "wd-1",
        title: "Laporan Tahap 1",
        realizedAmount: "400000",
        distributedAt: "2026-12-10",
        recipientDescription: "30 keluarga dhuafa wilayah timur",
        activitySummary: "Penyaluran paket sembako berlangsung tertib.",
        evidenceUrls: ["https://example.com/bukti.jpg"],
        submitNow: true,
      },
      [],
      {},
      { repo },
    );
    expect(exceeded).toMatchObject({ ok: false, statusCode: 409 });

    const saved = await saveOrSubmitOrganizerLpj(
      ORGANIZER_USER,
      {
        withdrawalId: "wd-1",
        title: "<b>Laporan Tahap 1</b>",
        realizedAmount: "300000",
        distributedAt: "2026-12-10",
        recipientDescription: "30 keluarga dhuafa <script>alert(1)</script> di Bandung",
        activitySummary:
          '<p>Penyaluran berjalan lancar.</p><script>alert("xss")</script>',
        evidenceUrls: ["https://example.com/bukti.jpg"],
        submitNow: true,
      },
      [],
      {},
      { repo },
    );
    expect(saved).toEqual({
      ok: true,
      lpjId: "lpj-1",
      status: OrganizerLPJStatus.SUBMITTED,
    });
    const call = upsertLpjInTx.mock.calls[0]?.[0];
    expect(call?.title).toBe("Laporan Tahap 1");
    expect(call?.recipientDescription).not.toContain("<script>");
    expect(call?.activitySummary).not.toContain("<script>");
    expect(call?.activitySummary).not.toContain("<p>");
    expect(call?.activitySummary).toBe("Penyaluran berjalan lancar.");
  });

  it("requires ADMIN for approval/revision and triggers broadcast on approval", async () => {
    const onReportPublished = vi.fn();
    const repo = makeRepo();

    const forbidden = await approveOrganizerLpj(
      ORGANIZER_USER,
      { lpjId: "lpj-1" },
      {},
      { repo, onReportPublished },
    );
    expect(forbidden).toMatchObject({ ok: false, statusCode: 403 });

    const approved = await approveOrganizerLpj(
      ADMIN_USER,
      { lpjId: "lpj-1" },
      { ip: "127.0.0.1" },
      { repo, onReportPublished },
    );
    expect(approved).toEqual({
      ok: true,
      distributionId: "dist-1",
      distributionReportId: "rep-1",
    });
    expect(onReportPublished).toHaveBeenCalledWith({
      kind: "DISTRIBUTION_REPORT",
      referenceId: "rep-1",
      programId: "prog-1",
      headline: "LPJ Tahap 1",
    });

    const revForbidden = await requestOrganizerLpjRevision(
      ORGANIZER_USER,
      { lpjId: "lpj-1", revisionNote: "Foto bukti kurang jelas, mohon unggah ulang." },
      {},
      { repo },
    );
    expect(revForbidden).toMatchObject({ ok: false, statusCode: 403 });

    const revOk = await requestOrganizerLpjRevision(
      ADMIN_USER,
      { lpjId: "lpj-1", revisionNote: "Foto bukti kurang jelas, mohon unggah ulang." },
      {},
      { repo },
    );
    expect(revOk).toEqual({ ok: true });
  });
});
