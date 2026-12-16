import { z } from "zod";
import { parseJakartaDateBoundary } from "@/lib/utils/format";
import { sanitizePlainText } from "@/lib/validations/donation";

const positiveNumber = (label: string, max = 1_000_000_000_000, min = 1) =>
  z.coerce
    .number({
      required_error: `${label} wajib diisi`,
      invalid_type_error: `${label} harus berupa angka`,
    })
    .finite(`${label} tidak valid`)
    .min(min, `${label} minimal ${min}`)
    .max(max, `${label} melebihi batas wajar`);

const rateNumber = (label: string) =>
  z.coerce
    .number({
      required_error: `${label} wajib diisi`,
      invalid_type_error: `${label} harus berupa angka`,
    })
    .finite(`${label} tidak valid`)
    .min(0.00001, `${label} minimal 0.00001`)
    .max(0.99999, `${label} harus di antara 0 dan 1 (maks 0.99999)`);

const optionalPositiveNumber = (label: string, max: number, min = 0.001) =>
  z.preprocess((value) => {
    if (value === "" || value === null || value === undefined) return null;
    return value;
  }, z.coerce.number({ invalid_type_error: `${label} harus berupa angka` }).finite(`${label} tidak valid`).min(min, `${label} minimal ${min}`).max(max, `${label} melebihi batas wajar`).nullable());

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
        if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
          return parseJakartaDateBoundary(value, "start");
        }
        return value;
      },
      z.coerce.date({
        invalid_type_error: "Tanggal berlaku efektif tidak valid",
      }),
    ),
    goldPricePerGram: positiveNumber("Harga emas per gram"),
    silverPricePerGram: positiveNumber("Harga perak per gram").default(15000),
    nisabGoldGrams: positiveNumber("Nisab emas (gram)", 10_000, 0.0001),
    nisabSilverGrams: positiveNumber("Nisab perak (gram)", 100_000, 0.0001).default(595),
    nisabIncomeMonthly: positiveNumber("Nisab penghasilan per bulan"),
    nisabMaal: positiveNumber("Nisab maal"),
    nisabAgricultureKg: positiveNumber("Nisab pertanian (kg)", 100_000, 1).default(653),
    agricultureCommodityPricePerKg: positiveNumber(
      "Harga gabah/beras pertanian per kg",
    ).default(7000),
    rateIncome: rateNumber("Tarif zakat penghasilan"),
    rateMaal: rateNumber("Tarif zakat maal"),
    rateAgricultureRain: rateNumber("Tarif pertanian tadah hujan").default(0.1),
    rateAgricultureIrrigated: rateNumber("Tarif pertanian irigasi").default(0.05),
    fitrahAmountPerPerson: positiveNumber("Nominal zakat fitrah per jiwa"),
    fitrahRiceKgPerPerson: optionalPositiveNumber(
      "Takaran beras fitrah per jiwa (kg)",
      100,
    ).default(null),
    fidyahAmountPerDay: positiveNumber("Nominal fidyah per hari").default(45000),
    kafaratMealUnitAmount: positiveNumber("Nominal santunan makan kafarat").default(30000),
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
