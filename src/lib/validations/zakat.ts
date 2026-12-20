import { z } from "zod";
import { DONATION_MAX_AMOUNT } from "@/config/donation";
import {
  ZAKAT_INPUT_MAX_AMOUNT,
  ZAKAT_MAX_GRAMS,
  ZAKAT_MAX_HARVEST_KG,
  ZAKAT_MAX_PERSON_COUNT,
} from "@/config/zakat";
import {
  donationHistoryStatusFilterSchema,
  historySearchSchema,
  INDONESIAN_PHONE_REGEX,
  normalizeIndonesianPhone,
  sanitizePlainText,
} from "@/lib/validations/donation";

const nonNegativeRupiah = (label: string) =>
  z
    .number({
      required_error: `${label} wajib diisi`,
      invalid_type_error: `${label} harus berupa angka`,
    })
    .int(`${label} harus bilangan bulat Rupiah`)
    .min(0, `${label} tidak boleh negatif`)
    .max(ZAKAT_INPUT_MAX_AMOUNT, `${label} melebihi batas wajar`);

export const zakatIncomeInputSchema = z
  .object({
    zakatType: z.literal("INCOME"),
    period: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
    monthlyIncome: nonNegativeRupiah("Penghasilan / gaji"),
    otherMonthlyIncome: nonNegativeRupiah("Penghasilan lain").default(0),
    monthlyDebt: nonNegativeRupiah("Cicilan atau utang jatuh tempo").default(0),
  })
  .strict();

export const zakatMaalInputSchema = z
  .object({
    zakatType: z.literal("MAAL"),
    savings: nonNegativeRupiah("Tabungan/deposito").default(0),
    goldSilver: nonNegativeRupiah("Emas/perak").default(0),
    investments: nonNegativeRupiah("Investasi").default(0),
    receivables: nonNegativeRupiah("Piutang lancar").default(0),
    businessAssets: nonNegativeRupiah("Aset usaha").default(0),
    debtDue: nonNegativeRupiah("Utang jatuh tempo").default(0),
    haulMet: z.boolean(),
  })
  .strict();

export const zakatFitrahInputSchema = z
  .object({
    zakatType: z.literal("FITRAH"),
    personCount: z
      .number({
        required_error: "Jumlah jiwa wajib diisi",
        invalid_type_error: "Jumlah jiwa harus berupa angka",
      })
      .int("Jumlah jiwa harus bilangan bulat")
      .min(1, "Jumlah jiwa minimal 1")
      .max(
        ZAKAT_MAX_PERSON_COUNT,
        `Jumlah jiwa maksimal ${ZAKAT_MAX_PERSON_COUNT}`,
      ),
    paymentMode: z.enum(["MONEY", "RICE"]).default("MONEY"),
  })
  .strict();

const nonNegativeDecimal = (label: string, max: number) =>
  z
    .number({
      required_error: `${label} wajib diisi`,
      invalid_type_error: `${label} harus berupa angka`,
    })
    .finite(`${label} tidak valid`)
    .min(0, `${label} tidak boleh negatif`)
    .max(max, `${label} melebihi batas wajar`);

export const zakatGoldSilverInputSchema = z
  .object({
    zakatType: z.literal("GOLD_SILVER"),
    metalType: z.enum(["GOLD", "SILVER"]).default("GOLD"),
    grossGrams: nonNegativeDecimal("Berat total logam mulia (gram)", ZAKAT_MAX_GRAMS),
    wornJewelryGrams: nonNegativeDecimal(
      "Berat perhiasan pemakaian wajar (gram)",
      ZAKAT_MAX_GRAMS,
    ).default(0),
    haulMet: z.boolean(),
  })
  .strict();

export const zakatTradeInputSchema = z
  .object({
    zakatType: z.literal("TRADE"),
    workingCapital: nonNegativeRupiah("Modal berputar / persediaan").default(0),
    businessCash: nonNegativeRupiah("Kas usaha").default(0),
    receivables: nonNegativeRupiah("Piutang lancar").default(0),
    shortTermDebt: nonNegativeRupiah("Utang usaha jatuh tempo").default(0),
    haulMet: z.boolean(),
  })
  .strict();

export const zakatInvestmentInputSchema = z
  .object({
    zakatType: z.literal("INVESTMENT"),
    mode: z.enum(["PORTFOLIO", "DIVIDEND_PROFIT"]).default("PORTFOLIO"),
    portfolioOrProfitValue: nonNegativeRupiah("Nilai portofolio / keuntungan").default(0),
    debtDue: nonNegativeRupiah("Kewajiban jatuh tempo").default(0),
    haulMet: z.boolean(),
  })
  .strict();

export const zakatAgricultureInputSchema = z
  .object({
    zakatType: z.literal("AGRICULTURE"),
    inputMode: z.enum(["KG", "RUPIAH"]).default("KG"),
    harvestKg: nonNegativeDecimal("Hasil panen bersih (kg)", ZAKAT_MAX_HARVEST_KG).default(0),
    harvestValueRupiah: nonNegativeRupiah("Nilai panen bersih (Rp)").default(0),
    irrigationType: z.enum(["RAIN_FED", "IRRIGATED"]).default("RAIN_FED"),
  })
  .strict();

export const zakatCalculationInputSchema = z.discriminatedUnion("zakatType", [
  zakatIncomeInputSchema,
  zakatMaalInputSchema,
  zakatFitrahInputSchema,
  zakatGoldSilverInputSchema,
  zakatTradeInputSchema,
  zakatInvestmentInputSchema,
  zakatAgricultureInputSchema,
]);

export type ZakatCalculationSchemaInput = z.infer<
  typeof zakatCalculationInputSchema
>;

export const createZakatTransactionSchema = z
  .object({
    calculation: zakatCalculationInputSchema,
    expectedConfigId: z.string().trim().min(1).max(64).optional(),
    expectedCalculatedAmount: z
      .number({ invalid_type_error: "Estimasi nominal zakat tidak valid" })
      .int("Estimasi nominal zakat harus bilangan bulat Rupiah")
      .positive("Estimasi nominal zakat harus lebih dari 0")
      .optional(),
    customAmount: z
      .number({ invalid_type_error: "Nominal bayar harus berupa angka" })
      .int("Nominal bayar harus bilangan bulat Rupiah")
      .positive("Nominal bayar harus lebih dari 0")
      .max(
        DONATION_MAX_AMOUNT,
        `Nominal maksimal Rp ${DONATION_MAX_AMOUNT.toLocaleString("id-ID")}`,
      )
      .optional(),
    muzakkiName: z.preprocess(
      (value) => (typeof value === "string" ? sanitizePlainText(value) : value),
      z
        .string({ required_error: "Nama muzakki wajib diisi" })
        .min(2, "Nama minimal 2 karakter")
        .max(100, "Nama maksimal 100 karakter"),
    ),
    muzakkiEmail: z.preprocess((value) => {
      if (typeof value !== "string") return value;
      const cleaned = sanitizePlainText(value).toLowerCase();
      return cleaned === "" ? undefined : cleaned;
    }, z.string().email("Format email tidak valid").max(120, "Email maksimal 120 karakter").optional()),
    muzakkiPhone: z.preprocess((value) => {
      if (typeof value !== "string") return value;
      const normalized = normalizeIndonesianPhone(value);
      return normalized === "" ? undefined : normalized;
    }, z.string().regex(INDONESIAN_PHONE_REGEX, "Format nomor WhatsApp Indonesia tidak valid (contoh: 081234567890)").optional()),
    isAnonymous: z.boolean().default(false),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.muzakkiEmail && !data.muzakkiPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["muzakkiEmail"],
        message: "Isi email atau nomor WhatsApp (minimal salah satu)",
      });
    }
  });

export type CreateZakatTransactionInput = z.infer<
  typeof createZakatTransactionSchema
>;

export const zakatHistoryQuerySchema = z.object({
  tab: z.enum(["donasi", "zakat"]).catch("donasi"),
  status: donationHistoryStatusFilterSchema.catch("semua"),
  halaman: z.coerce.number().int().positive().catch(1),
  q: historySearchSchema.catch(undefined),
});
