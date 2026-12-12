import { z } from "zod";
import { sanitizePlainText } from "@/lib/validations/donation";

const positiveNumber = (label: string, max = 1_000_000_000_000) =>
  z.coerce
    .number({
      required_error: `${label} wajib diisi`,
      invalid_type_error: `${label} harus berupa angka`,
    })
    .finite(`${label} tidak valid`)
    .gt(0, `${label} harus lebih besar dari 0`)
    .max(max, `${label} melebihi batas wajar`);

const rateNumber = (label: string) =>
  z.coerce
    .number({
      required_error: `${label} wajib diisi`,
      invalid_type_error: `${label} harus berupa angka`,
    })
    .finite(`${label} tidak valid`)
    .gt(0, `${label} harus lebih besar dari 0`)
    .lt(1, `${label} harus di antara 0 dan 1 (mis. 0.025)`);

const optionalPositiveNumber = (label: string, max: number) =>
  z.preprocess((value) => {
    if (value === "" || value === null || value === undefined) return null;
    return value;
  }, z.coerce.number({ invalid_type_error: `${label} harus berupa angka` }).finite(`${label} tidak valid`).gt(0, `${label} harus lebih besar dari 0`).max(max, `${label} melebihi batas wajar`).nullable());

const optionalHijriYear = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) return null;
  return value;
}, z.coerce.number({ invalid_type_error: "Tahun Hijriah harus berupa angka" }).int("Tahun Hijriah harus bilangan bulat").min(1400, "Tahun Hijriah minimal 1400").max(1600, "Tahun Hijriah maksimal 1600").nullable());

export const zakatConfigInputSchema = z
  .object({
    effectiveFrom: z.preprocess(
      (value) => {
        if (value === "" || value === null || value === undefined) {
          return new Date();
        }
        return value;
      },
      z.coerce.date({
        invalid_type_error: "Tanggal berlaku efektif tidak valid",
      }),
    ),
    goldPricePerGram: positiveNumber("Harga emas per gram"),
    nisabGoldGrams: positiveNumber("Nisab emas (gram)", 10_000),
    nisabIncomeMonthly: positiveNumber("Nisab penghasilan per bulan"),
    nisabMaal: positiveNumber("Nisab maal"),
    rateIncome: rateNumber("Tarif zakat penghasilan"),
    rateMaal: rateNumber("Tarif zakat maal"),
    fitrahAmountPerPerson: positiveNumber("Nominal zakat fitrah per jiwa"),
    fitrahRiceKgPerPerson: optionalPositiveNumber(
      "Takaran beras fitrah per jiwa (kg)",
      100,
    ).default(null),
    hijriYear: optionalHijriYear.default(null),
    sourceNote: z.preprocess(
      (value) => (typeof value === "string" ? sanitizePlainText(value) : value),
      z
        .string({ required_error: "Sumber rujukan wajib diisi" })
        .min(5, "Sumber rujukan minimal 5 karakter")
        .max(500, "Sumber rujukan maksimal 500 karakter"),
    ),
  })
  .strict();

export type ZakatConfigInput = z.infer<typeof zakatConfigInputSchema>;
