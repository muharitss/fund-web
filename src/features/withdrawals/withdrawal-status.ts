import { WithdrawalStatus } from "@prisma/client";
export { maskAccountNumber } from "@/features/audit/services/redact";

const ALLOWED_WITHDRAWAL_TRANSITIONS: Record<
  WithdrawalStatus,
  readonly WithdrawalStatus[]
> = {
  PENDING: [
    WithdrawalStatus.APPROVED,
    WithdrawalStatus.REJECTED,
    WithdrawalStatus.CANCELLED,
  ],
  APPROVED: [WithdrawalStatus.PAID],
  REJECTED: [],
  PAID: [],
  CANCELLED: [],
};

export function getAllowedNextWithdrawalStatuses(
  from: WithdrawalStatus,
): readonly WithdrawalStatus[] {
  return ALLOWED_WITHDRAWAL_TRANSITIONS[from] ?? [];
}

export function canTransitionWithdrawalStatus(
  from: WithdrawalStatus,
  to: WithdrawalStatus,
): boolean {
  return getAllowedNextWithdrawalStatuses(from).includes(to);
}
