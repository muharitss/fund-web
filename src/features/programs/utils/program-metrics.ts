import { ProgramCategoryType, ProgramStatus } from "@prisma/client";
import type { MoneyInput } from "@/lib/utils/format";

export const PROGRAM_CATEGORY_LABELS: Record<ProgramCategoryType, string> = {
  AL_QURAN: "Al-Qur'an",
  SEDEKAH: "Sedekah",
  WAKAF: "Wakaf",
  ZAKAT: "Zakat",
};

export interface ProgramProgressResult {
  percent: number;
  rawPercent: number;
  collected: number;
  target: number;
}

function toNonNegativeNumber(value: MoneyInput): number {
  const num = Number(typeof value === "number" ? value : value.toString());
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

/** Hitung progres program: percent dibatasi 0..100, aman terhadap target 0. */
export function calculateProgramProgress(
  collectedAmount: MoneyInput,
  targetAmount: MoneyInput,
): ProgramProgressResult {
  const collected = toNonNegativeNumber(collectedAmount);
  const target = toNonNegativeNumber(targetAmount);

  if (target <= 0) {
    return { percent: 0, rawPercent: 0, collected, target: 0 };
  }

  const rawPercent = Math.round((collected / target) * 100);
  const percent = Math.max(0, Math.min(100, rawPercent));
  return { percent, rawPercent, collected, target };
}

export interface RemainingDaysResult {
  status: "unlimited" | "active" | "ended";
  daysLeft: number | null;
  label: string;
}

/** Hitung sisa hari program dari endDate dengan label Bahasa Indonesia. */
export function getRemainingDays(
  endDate: Date | string | null | undefined,
  now: Date = new Date(),
): RemainingDaysResult {
  if (!endDate) {
    return { status: "unlimited", daysLeft: null, label: "Tanpa batas waktu" };
  }

  const parsed = endDate instanceof Date ? endDate : new Date(endDate);
  if (Number.isNaN(parsed.getTime())) {
    return { status: "unlimited", daysLeft: null, label: "Tanpa batas waktu" };
  }

  const diffMs = parsed.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { status: "ended", daysLeft: 0, label: "Berakhir" };
  }

  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return {
    status: "active",
    daysLeft,
    label: `${daysLeft} hari lagi`,
  };
}

/** Tentukan apakah program masih menerima donasi (status ACTIVE dan belum berakhir). */
export function canDonateToProgram(
  status: ProgramStatus,
  endDate: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (status !== ProgramStatus.ACTIVE) return false;
  return getRemainingDays(endDate, now).status !== "ended";
}

/** Masking nama pendoa jika anonim atau kosong. */
export function getPrayerAuthorName(
  displayName: string | null | undefined,
  isAnonymous: boolean,
): string {
  if (isAnonymous) return "Hamba Allah";
  const trimmed = displayName?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : "Hamba Allah";
}
