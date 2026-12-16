import { ProgramReportReason, ProgramReportStatus, Role } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  reviewProgramReport,
  submitProgramReport,
  type ProgramReportRepository,
} from "@/features/programs/services/program-abuse-report";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

describe("program abuse report & admin review integration", () => {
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
});
