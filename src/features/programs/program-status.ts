import { ProgramStatus } from "@prisma/client";

const ALLOWED_PROGRAM_TRANSITIONS: Record<ProgramStatus, readonly ProgramStatus[]> = {
  DRAFT: [],
  PENDING: [ProgramStatus.APPROVED, ProgramStatus.REJECTED],
  APPROVED: [ProgramStatus.ACTIVE],
  ACTIVE: [ProgramStatus.SUSPENDED, ProgramStatus.COMPLETED],
  SUSPENDED: [ProgramStatus.ACTIVE],
  COMPLETED: [],
  REJECTED: [],
};

export function getAllowedNextProgramStatuses(
  from: ProgramStatus,
): readonly ProgramStatus[] {
  return ALLOWED_PROGRAM_TRANSITIONS[from] ?? [];
}

export function canTransitionProgramStatus(
  from: ProgramStatus,
  to: ProgramStatus,
): boolean {
  return getAllowedNextProgramStatuses(from).includes(to);
}

export function requiresReasonForProgramTransition(to: ProgramStatus): boolean {
  return to === ProgramStatus.REJECTED || to === ProgramStatus.SUSPENDED;
}
