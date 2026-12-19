import { ProgramStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  changeProgramStatus,
  type ChangeProgramStatusRepository,
} from "@/features/programs/services/change-program-status";
import {
  approveProgram,
  rejectProgram,
  type ReviewProgramRepository,
} from "@/features/programs/services/review-program";

const ADMIN = { id: "admin-1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
const USER = { id: "user-1", role: Role.USER, name: "User", email: "u@test.com" };

describe("Admin program review & status management", () => {
  it("rejects non-admin attempts and requires reason for reject/suspend", async () => {
    const reviewRepo: ReviewProgramRepository = {
      findProgramById: vi.fn(),
      applyReviewInTx: vi.fn(),
    };

    const nonAdminRes = await approveProgram(USER, "prog-1", {}, { repo: reviewRepo });
    expect(nonAdminRes).toMatchObject({ ok: false, statusCode: 403 });

    const shortReasonRes = await rejectProgram(ADMIN, "prog-1", "kurang", {}, { repo: reviewRepo });
    expect(shortReasonRes).toMatchObject({ ok: false, statusCode: 400 });
    expect(reviewRepo.applyReviewInTx).not.toHaveBeenCalled();
  });

  it("approves and activates PENDING program with audit and notification", async () => {
    const applyReviewInTx = vi.fn().mockResolvedValue(undefined);
    const reviewRepo: ReviewProgramRepository = {
      findProgramById: async () => ({
        id: "prog-1",
        title: "Sedekah Pangan",
        status: ProgramStatus.PENDING,
        publishedAt: null,
        organizerUserId: "org-user-1",
      }),
      applyReviewInTx,
    };

    const res = await approveProgram(
      ADMIN,
      "prog-1",
      { activateImmediately: true },
      { repo: reviewRepo, now: () => new Date("2026-12-12T10:00:00Z") },
    );

    expect(res).toEqual({ ok: true, status: ProgramStatus.ACTIVE });
    expect(applyReviewInTx).toHaveBeenCalledWith(
      expect.objectContaining({
        programId: "prog-1",
        fromStatus: ProgramStatus.PENDING,
        toStatus: ProgramStatus.ACTIVE,
        action: "PROGRAM_ACTIVATED",
        organizerUserId: "org-user-1",
      }),
    );
  });

  it("blocks invalid status transitions and requires reason on suspend", async () => {
    const applyStatusChangeInTx = vi.fn().mockResolvedValue(undefined);
    const statusRepo: ChangeProgramStatusRepository = {
      findById: async () => ({
        id: "prog-2",
        title: "Program Aktif",
        status: ProgramStatus.ACTIVE,
        publishedAt: new Date("2026-12-01T00:00:00Z"),
        organizerUserId: "org-user-2",
      }),
      applyStatusChangeInTx,
    };

    const invalidRes = await changeProgramStatus(
      ADMIN,
      { programId: "prog-2", nextStatus: ProgramStatus.APPROVED },
      {},
      { repo: statusRepo },
    );
    expect(invalidRes).toMatchObject({ ok: false, statusCode: 409 });

    const noReasonSuspend = await changeProgramStatus(
      ADMIN,
      { programId: "prog-2", nextStatus: ProgramStatus.SUSPENDED, reason: "pendek" },
      {},
      { repo: statusRepo },
    );
    expect(noReasonSuspend).toMatchObject({ ok: false, statusCode: 400 });

    const okSuspend = await changeProgramStatus(
      ADMIN,
      {
        programId: "prog-2",
        nextStatus: ProgramStatus.SUSPENDED,
        reason: "Menunggu klarifikasi laporan lapangan.",
      },
      {},
      { repo: statusRepo },
    );
    expect(okSuspend).toEqual({ ok: true, status: ProgramStatus.SUSPENDED });
    expect(applyStatusChangeInTx).toHaveBeenCalledTimes(1);
  });

  it("blocks approving or activating program when organizer is unverified or inactive", async () => {
    const applyReviewInTx = vi.fn().mockResolvedValue(undefined);
    const unverifiedReviewRepo: ReviewProgramRepository = {
      findProgramById: async () => ({
        id: "prog-unverified",
        title: "Program Organizer Belum Verifikasi",
        status: ProgramStatus.PENDING,
        publishedAt: null,
        organizerId: "org-submitted",
        organizerUserId: "org-user-3",
        organizerVerifiedActive: false,
      }),
      applyReviewInTx,
    };

    const approveBlocked = await approveProgram(
      ADMIN,
      "prog-unverified",
      { activateImmediately: true },
      { repo: unverifiedReviewRepo },
    );
    expect(approveBlocked).toMatchObject({ ok: false, statusCode: 409 });
    expect(applyReviewInTx).not.toHaveBeenCalled();

    const applyStatusChangeInTx = vi.fn().mockResolvedValue(undefined);
    const approvedStatusRepo: ChangeProgramStatusRepository = {
      findById: async () => ({
        id: "prog-approved",
        title: "Program Siap Aktif",
        status: ProgramStatus.APPROVED,
        publishedAt: null,
        organizerId: "org-revoked",
        organizerUserId: "org-user-4",
        organizerVerifiedActive: false,
      }),
      applyStatusChangeInTx,
    };

    const activateBlocked = await changeProgramStatus(
      ADMIN,
      { programId: "prog-approved", nextStatus: ProgramStatus.ACTIVE },
      {},
      { repo: approvedStatusRepo },
    );
    expect(activateBlocked).toMatchObject({ ok: false, statusCode: 409 });

    const suspendedStatusRepo: ChangeProgramStatusRepository = {
      findById: async () => ({
        id: "prog-suspended",
        title: "Program Ditangguhkan",
        status: ProgramStatus.SUSPENDED,
        publishedAt: new Date("2026-12-01T00:00:00Z"),
        organizerId: "org-inactive",
        organizerUserId: "org-user-5",
        organizerVerifiedActive: false,
      }),
      applyStatusChangeInTx,
    };

    const restoreBlocked = await changeProgramStatus(
      ADMIN,
      { programId: "prog-suspended", nextStatus: ProgramStatus.ACTIVE },
      {},
      { repo: suspendedStatusRepo },
    );
    expect(restoreBlocked).toMatchObject({ ok: false, statusCode: 409 });
    expect(applyStatusChangeInTx).not.toHaveBeenCalled();
  });
});
