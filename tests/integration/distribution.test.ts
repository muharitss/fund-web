import { DistributionReportStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  createDistribution,
  type CreateDistributionRepository,
} from "@/features/distributions/services/create-distribution";
import {
  createDistributionReport,
  updateDraftDistributionReport,
  type CreateReportRepository,
} from "@/features/distributions/services/create-report";
import {
  publishDistributionReport,
  type PublishReportRepository,
} from "@/features/distributions/services/publish-report";

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

describe("Distribution & DistributionReport consistency", () => {
  it("rejects distribution exceeding PAID withdrawals and non-admin requests", async () => {
    const repo: CreateDistributionRepository = {
      createInTx: async () => ({
        ok: false,
        statusCode: 409,
        message: "Total penyaluran tidak boleh melebihi total pencairan PAID.",
      }),
    };

    const nonAdmin = await createDistribution(
      USER,
      {
        programId: "prog-1",
        amount: "100000",
        distributedAt: "2026-12-10",
        recipientDescription: "20 keluarga dhuafa di Bandung",
        description: "Penyaluran bantuan pangan tahap pertama.",
      },
      {},
      { repo },
    );
    expect(nonAdmin).toMatchObject({ ok: false, statusCode: 403 });

    const exceeded = await createDistribution(
      ADMIN,
      {
        programId: "prog-1",
        amount: "999999",
        distributedAt: "2026-12-10",
        recipientDescription: "20 keluarga dhuafa di Bandung",
        description: "Penyaluran bantuan pangan tahap pertama.",
      },
      {},
      { repo },
    );
    expect(exceeded).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("rejects distributions from different programs or outside report period and computes total automatically", async () => {
    const createReportInTx = vi.fn().mockResolvedValue({ id: "rep-1" });
    const repo: CreateReportRepository = {
      findDistributionsByIds: async (ids) => {
        if (ids.includes("dist-other-prog")) {
          return [
            {
              id: "dist-1",
              programId: "prog-1",
              amount: "100000",
              distributedAt: new Date("2026-12-05T10:00:00Z"),
            },
            {
              id: "dist-other-prog",
              programId: "prog-2",
              amount: "50000",
              distributedAt: new Date("2026-12-06T10:00:00Z"),
            },
          ];
        }
        return [
          {
            id: "dist-1",
            programId: "prog-1",
            amount: "100000",
            distributedAt: new Date("2026-12-05T10:00:00Z"),
          },
          {
            id: "dist-2",
            programId: "prog-1",
            amount: "75000",
            distributedAt: new Date("2026-12-08T10:00:00Z"),
          },
        ];
      },
      findReportById: async () => ({
        id: "rep-published",
        programId: "prog-1",
        status: DistributionReportStatus.PUBLISHED,
      }),
      createReportInTx,
      updateDraftReportInTx: vi.fn(),
    };

    const crossProgram = await createDistributionReport(
      ADMIN,
      {
        programId: "prog-1",
        title: "Laporan Tahap 1",
        summary: "Ringkasan penyaluran bantuan tahap pertama di wilayah sasaran.",
        periodStart: "2026-12-01",
        periodEnd: "2026-12-10",
        distributionIds: ["dist-1", "dist-other-prog"],
      },
      {},
      { repo },
    );
    expect(crossProgram).toMatchObject({ ok: false, statusCode: 400 });

    const outOfPeriod = await createDistributionReport(
      ADMIN,
      {
        programId: "prog-1",
        title: "Laporan Tahap 1",
        summary: "Ringkasan penyaluran bantuan tahap pertama di wilayah sasaran.",
        periodStart: "2026-12-06",
        periodEnd: "2026-12-10",
        distributionIds: ["dist-1", "dist-2"],
      },
      {},
      { repo },
    );
    expect(outOfPeriod).toMatchObject({ ok: false, statusCode: 400 });

    const okReport = await createDistributionReport(
      ADMIN,
      {
        programId: "prog-1",
        title: "Laporan Tahap 1",
        summary: "Ringkasan penyaluran bantuan tahap pertama di wilayah sasaran.",
        periodStart: "2026-12-01",
        periodEnd: "2026-12-10",
        distributionIds: ["dist-1", "dist-2"],
      },
      {},
      { repo },
    );
    expect(okReport).toEqual({
      ok: true,
      reportId: "rep-1",
      totalDistributed: "175000",
    });

    const editPublished = await updateDraftDistributionReport(
      ADMIN,
      "rep-published",
      {
        programId: "prog-1",
        title: "Laporan Diubah",
        summary: "Mencoba mengubah laporan yang sudah terbit.",
        periodStart: "2026-12-01",
        periodEnd: "2026-12-10",
        distributionIds: ["dist-1"],
      },
      {},
      { repo },
    );
    expect(editPublished).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("publishes draft report and recomputes totalDistributed", async () => {
    const publishInTx = vi.fn().mockResolvedValue(undefined);
    const pubRepo: PublishReportRepository = {
      findById: async () => ({
        id: "rep-1",
        status: DistributionReportStatus.DRAFT,
        itemAmounts: ["100000", "250000"],
      }),
      publishInTx,
    };

    const res = await publishDistributionReport(ADMIN, "rep-1", {}, { repo: pubRepo });
    expect(res).toEqual({ ok: true });
    expect(publishInTx).toHaveBeenCalledWith(
      expect.objectContaining({
        reportId: "rep-1",
        totalDistributed: "350000",
      }),
    );
  });
});
