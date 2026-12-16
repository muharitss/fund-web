import { WorshipReminderFrequency, WorshipReminderType } from "@prisma/client";
import { z } from "zod";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import { sanitizePlainText } from "@/lib/validations/donation";

const optionalTitle = z.preprocess((value) => {
  if (typeof value !== "string") return undefined;
  const cleaned = sanitizePlainText(value);
  return cleaned === "" ? undefined : cleaned;
}, z.string().min(2, "Judul minimal 2 karakter").max(80, "Judul maksimal 80 karakter").optional());

const optionalProgramId = z.preprocess((value) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}, z.string().min(1).max(64).nullable().optional());

const optionalSuggestedAmount = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) return null;
  return Number(value);
}, z.number({ invalid_type_error: "Nominal saran harus berupa angka" }).int("Nominal saran harus bilangan bulat Rupiah").min(DONATION_MIN_AMOUNT, `Nominal saran minimal Rp ${DONATION_MIN_AMOUNT.toLocaleString("id-ID")}`).max(DONATION_MAX_AMOUNT, `Nominal saran maksimal Rp ${DONATION_MAX_AMOUNT.toLocaleString("id-ID")}`).nullable().optional());

export const createWorshipReminderSchema = z
  .object({
    type: z.nativeEnum(WorshipReminderType),
    title: optionalTitle,
    programId: optionalProgramId,
    suggestedAmount: optionalSuggestedAmount,
    frequency: z.nativeEnum(WorshipReminderFrequency),
    nextRunAt: z.coerce.date().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.type === WorshipReminderType.ZAKAT_HAUL &&
      data.frequency !== WorshipReminderFrequency.YEARLY
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["frequency"],
        message: "Pengingat haul zakat menggunakan frekuensi tahunan (YEARLY).",
      });
    }
  });

export const updateWorshipReminderSchema = z
  .object({
    title: optionalTitle,
    programId: optionalProgramId,
    suggestedAmount: optionalSuggestedAmount,
    frequency: z.nativeEnum(WorshipReminderFrequency).optional(),
    isActive: z.boolean().optional(),
    nextRunAt: z.coerce.date().optional(),
  })
  .strict();

export type CreateWorshipReminderInput = z.infer<
  typeof createWorshipReminderSchema
>;
export type UpdateWorshipReminderInput = z.infer<
  typeof updateWorshipReminderSchema
>;

/** Hitung jadwal pengingat awal dalam UTC (06:00 WIB untuk harian/Jumat/bulanan). */
export function computeInitialReminderRunAt(
  frequency: WorshipReminderFrequency,
  now: Date = new Date(),
): Date {
  // 06:00 WIB = 23:00 UTC hari sebelumnya; gunakan +7 jam untuk menentukan tanggal Jakarta.
  const jakartaMs = now.getTime() + 7 * 60 * 60 * 1000;
  const jakartaDate = new Date(jakartaMs);

  if (frequency === WorshipReminderFrequency.DAILY) {
    const next = new Date(
      Date.UTC(
        jakartaDate.getUTCFullYear(),
        jakartaDate.getUTCMonth(),
        jakartaDate.getUTCDate() + 1,
        23,
        0,
        0,
        0,
      ),
    );
    // Koreksi ke 06:00 WIB pada tanggal Jakarta+1 = UTC 23:00 pada tanggal Jakarta
    return new Date(next.getTime() - 24 * 60 * 60 * 1000);
  }

  if (frequency === WorshipReminderFrequency.WEEKLY_FRIDAY) {
    const day = jakartaDate.getUTCDay(); // 0=Min .. 5=Jum
    const daysUntilFriday = day < 5 ? 5 - day : 7 - (day - 5);
    const offset = daysUntilFriday === 0 ? 7 : daysUntilFriday;
    return new Date(
      Date.UTC(
        jakartaDate.getUTCFullYear(),
        jakartaDate.getUTCMonth(),
        jakartaDate.getUTCDate() + offset - 1,
        23,
        0,
        0,
        0,
      ),
    );
  }

  if (frequency === WorshipReminderFrequency.MONTHLY) {
    return new Date(
      Date.UTC(
        jakartaDate.getUTCFullYear(),
        jakartaDate.getUTCMonth() + 1,
        jakartaDate.getUTCDate() - 1,
        23,
        0,
        0,
        0,
      ),
    );
  }

  // YEARLY (haul 354 hari Hijriah)
  return new Date(now.getTime() + 354 * 24 * 60 * 60 * 1000);
}

/** Majukan nextRunAt secara deterministik melewati waktu `now`. */
export function advanceReminderNextRunAt(
  frequency: WorshipReminderFrequency,
  currentNextRunAt: Date,
  now: Date = new Date(),
): Date {
  let candidate = new Date(currentNextRunAt.getTime());
  const stepOnce = (d: Date): Date => {
    if (frequency === WorshipReminderFrequency.DAILY) {
      return new Date(d.getTime() + 24 * 60 * 60 * 1000);
    }
    if (frequency === WorshipReminderFrequency.WEEKLY_FRIDAY) {
      return new Date(d.getTime() + 7 * 24 * 60 * 60 * 1000);
    }
    if (frequency === WorshipReminderFrequency.MONTHLY) {
      const next = new Date(d.getTime());
      next.setUTCMonth(next.getUTCMonth() + 1);
      return next;
    }
    return new Date(d.getTime() + 354 * 24 * 60 * 60 * 1000);
  };

  for (let i = 0; i < 400; i += 1) {
    candidate = stepOnce(candidate);
    if (candidate.getTime() > now.getTime()) {
      return candidate;
    }
  }
  return computeInitialReminderRunAt(frequency, now);
}
