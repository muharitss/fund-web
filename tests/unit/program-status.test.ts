import { ProgramStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  canTransitionProgramStatus,
  getAllowedNextProgramStatuses,
  requiresReasonForProgramTransition,
} from "@/features/programs/program-status";

describe("Program status transitions", () => {
  it("allows only valid admin transitions", () => {
    expect(canTransitionProgramStatus(ProgramStatus.PENDING, ProgramStatus.APPROVED)).toBe(true);
    expect(canTransitionProgramStatus(ProgramStatus.PENDING, ProgramStatus.REJECTED)).toBe(true);
    expect(canTransitionProgramStatus(ProgramStatus.APPROVED, ProgramStatus.ACTIVE)).toBe(true);
    expect(canTransitionProgramStatus(ProgramStatus.ACTIVE, ProgramStatus.SUSPENDED)).toBe(true);
    expect(canTransitionProgramStatus(ProgramStatus.ACTIVE, ProgramStatus.COMPLETED)).toBe(true);
    expect(canTransitionProgramStatus(ProgramStatus.SUSPENDED, ProgramStatus.ACTIVE)).toBe(true);

    // Invalid transitions
    expect(canTransitionProgramStatus(ProgramStatus.DRAFT, ProgramStatus.ACTIVE)).toBe(false);
    expect(canTransitionProgramStatus(ProgramStatus.PENDING, ProgramStatus.ACTIVE)).toBe(false);
    expect(canTransitionProgramStatus(ProgramStatus.COMPLETED, ProgramStatus.ACTIVE)).toBe(false);
    expect(canTransitionProgramStatus(ProgramStatus.REJECTED, ProgramStatus.APPROVED)).toBe(false);
    expect(getAllowedNextProgramStatuses(ProgramStatus.COMPLETED)).toEqual([]);
  });

  it("requires reason for REJECTED and SUSPENDED", () => {
    expect(requiresReasonForProgramTransition(ProgramStatus.REJECTED)).toBe(true);
    expect(requiresReasonForProgramTransition(ProgramStatus.SUSPENDED)).toBe(true);
    expect(requiresReasonForProgramTransition(ProgramStatus.ACTIVE)).toBe(false);
  });
});
