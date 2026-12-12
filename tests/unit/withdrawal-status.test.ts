import { WithdrawalStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  canTransitionWithdrawalStatus,
  maskAccountNumber,
} from "@/features/withdrawals/withdrawal-status";

describe("Withdrawal status transitions & masking", () => {
  it("enforces valid withdrawal state machine", () => {
    expect(canTransitionWithdrawalStatus(WithdrawalStatus.PENDING, WithdrawalStatus.APPROVED)).toBe(true);
    expect(canTransitionWithdrawalStatus(WithdrawalStatus.PENDING, WithdrawalStatus.REJECTED)).toBe(true);
    expect(canTransitionWithdrawalStatus(WithdrawalStatus.PENDING, WithdrawalStatus.CANCELLED)).toBe(true);
    expect(canTransitionWithdrawalStatus(WithdrawalStatus.APPROVED, WithdrawalStatus.PAID)).toBe(true);

    expect(canTransitionWithdrawalStatus(WithdrawalStatus.PENDING, WithdrawalStatus.PAID)).toBe(false);
    expect(canTransitionWithdrawalStatus(WithdrawalStatus.APPROVED, WithdrawalStatus.CANCELLED)).toBe(false);
    expect(canTransitionWithdrawalStatus(WithdrawalStatus.PAID, WithdrawalStatus.REJECTED)).toBe(false);
    expect(canTransitionWithdrawalStatus(WithdrawalStatus.REJECTED, WithdrawalStatus.APPROVED)).toBe(false);
  });

  it("masks bank account numbers leaving only last 4 digits", () => {
    expect(maskAccountNumber("7123456789")).toBe("•••• 6789");
    expect(maskAccountNumber("1234")).toBe("••••");
  });
});
