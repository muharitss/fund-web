import {
  ProgramReportReason,
  ProgramReportStatus,
  ProgramStatus,
  Role,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  programReport: { findUnique: vi.fn(), update: vi.fn() },
  program: { update: vi.fn() },
  auditLog: { create: vi.fn() },
  notification: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: prismaMock,
}));
import {
  reviewProgramReport,
  submitProgramReport,
  type ProgramReportRepository,
} from "@/features/programs/services/program-abuse-report";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

describe("program abuse report & admin review integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock),
    );
  });

  it("validates, rate-limits, and creates program report, then enforces ADMIN role on review", async () => {
    const reports: Array<{
      id: string;
      programId: string;
      status: ProgramReportStatus;
      reason: ProgramReportReason;
      details: string;
    }> = [];
    let programSuspended = false;
    const audits: string[] = [];

    const repo: ProgramReportRepository = {
      async findPublicProgram(programId) {
        return programId === "prog-1" ? { id: "prog-1" } : null;
      },
      async createReport(input) {
        const id = `rep-${reports.length + 1}`;
        reports.push({
          id,
          programId: input.programId,
          status: ProgramReportStatus.OPEN,
          reason: input.reason,
          details: input.details,
        });
        return { id };
      },
      async findAdminReviewer(adminId) {
        if (adminId === "admin-1") return { id: "admin-1", role: Role.ADMIN };
        if (adminId === "user-1") return { id: "user-1", role: Role.USER };
        return null;
      },
      async reviewReportTransaction({ reportId, status, suspendProgram }) {
        const row = reports.find((r) => r.id === reportId);
        if (!row) return "NOT_FOUND";
        row.status = status;
        if (suspendProgram && status === ProgramReportStatus.REVIEWED) {
          programSuspended = true;
          audits.push("PROGRAM_SUSPENDED");
        }
        audits.push("PROGRAM_REPORT_REVIEWED");
        return "OK";
      },
    };

    const rateLimitStore = new MemoryRateLimitStore();

    // Too short details -> 400
    const badRes = await submitProgramReport(
      {
        programId: "prog-1",
        reason: ProgramReportReason.INACCURATE_INFO,
        details: "pendek",
      },
      { userId: null, clientIp: "10.0.0.2" },
      { repo, rateLimitStore },
    );
    expect(badRes.ok).toBe(false);

    // Valid report
    const okRes = await submitProgramReport(
      {
        programId: "prog-1",
        reason: ProgramReportReason.SUSPECTED_FRAUD,
        details: "Foto dan deskripsi tidak sesuai kondisi lapangan yang terverifikasi.",
        reporterEmail: "pelapor@example.org",
      },
      { userId: null, clientIp: "10.0.0.2" },
      { repo, rateLimitStore },
    );
    expect(okRes).toEqual({ ok: true, reportId: "rep-1" });

    // Non-admin review -> 403
    const nonAdmin = await reviewProgramReport(
      {
        reportId: "rep-1",
        status: ProgramReportStatus.REVIEWED,
        suspendProgram: true,
      },
      { adminId: "user-1", ip: "127.0.0.1" },
      { repo },
    );
    expect(nonAdmin).toEqual({
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang berwenang meninjau aduan program.",
    });

    // Admin review + suspend
    const adminOk = await reviewProgramReport(
      {
        reportId: "rep-1",
        status: ProgramReportStatus.REVIEWED,
        adminNote: "Diverifikasi dan program ditangguhkan",
        suspendProgram: true,
      },
      { adminId: "admin-1", ip: "127.0.0.1" },
      { repo },
    );
    expect(adminOk).toEqual({ ok: true });
    expect(reports[0]?.status).toBe(ProgramReportStatus.REVIEWED);
    expect(programSuspended).toBe(true);
    expect(audits).toEqual(["PROGRAM_SUSPENDED", "PROGRAM_REPORT_REVIEWED"]);
  });

  it("rejects suspending COMPLETED program and writes reason + notification for ACTIVE program", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: Role.ADMIN,
      adminSubRole: null,
    });
    prismaMock.programReport.findUnique.mockResolvedValueOnce({
      id: "rep-completed",
      status: ProgramReportStatus.OPEN,
      programId: "prog-done",
      program: {
        status: ProgramStatus.COMPLETED,
        title: "Program Selesai",
        organizer: { userId: "org-user-1" },
      },
    });

    const invalidRes = await reviewProgramReport(
      {
        reportId: "rep-completed",
        status: ProgramReportStatus.REVIEWED,
        adminNote: "Mencoba menangguhkan program selesai",
        suspendProgram: true,
      },
      { adminId: "admin-1", ip: "127.0.0.1" },
    );
    expect(invalidRes).toMatchObject({ ok: false, statusCode: 409 });
    expect(prismaMock.programReport.update).not.toHaveBeenCalled();
    expect(prismaMock.program.update).not.toHaveBeenCalled();

    prismaMock.programReport.findUnique.mockResolvedValueOnce({
      id: "rep-active",
      status: ProgramReportStatus.OPEN,
      programId: "prog-active",
      program: {
        status: ProgramStatus.ACTIVE,
        title: "Program Aktif",
        organizer: { userId: "org-user-2" },
      },
    });

    const activeRes = await reviewProgramReport(
      {
        reportId: "rep-active",
        status: ProgramReportStatus.REVIEWED,
        adminNote: "Bukti aduan valid, menunggu klarifikasi organizer.",
        suspendProgram: true,
      },
      { adminId: "admin-1", ip: "127.0.0.1" },
    );
    expect(activeRes).toEqual({ ok: true });
    expect(prismaMock.program.update).toHaveBeenCalledWith({
      where: { id: "prog-active" },
      data: {
        status: ProgramStatus.SUSPENDED,
        rejectionReason: "Bukti aduan valid, menunggu klarifikasi organizer.",
      },
    });
    expect(prismaMock.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "org-user-2",
          title: "Program Ditangguhkan",
        }),
      }),
    );
  });
});
