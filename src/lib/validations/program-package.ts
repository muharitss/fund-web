import { z } from "zod";
import { DONATION_MAX_AMOUNT, DONATION_MIN_AMOUNT } from "@/config/donation";
import { formatMoneyCents, toMoneyCents, type MoneyCentInput } from "@/lib/utils/money";

export const PACKAGE_MAX_COUNT_PER_PROGRAM = 10;
export const PACKAGE_MAX_QUANTITY = 1000;

export const programPackageInputSchema = z
  .object({
    id: z.string().trim().min(1).max(64).optional(),
    title: z
      .string()
      .trim()
      .min(2, "Judul paket minimal 2 karakter.")
      .max(80, "Judul paket maksimal 80 karakter."),
    description: z
      .string()
      .trim()
      .max(200, "Deskripsi paket maksimal 200 karakter.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    unitLabel: z
      .string()
      .trim()
      .min(1, "Satuan unit wajib diisi.")
      .max(30, "Satuan unit maksimal 30 karakter."),
    unitAmount: z.coerce
      .number({ invalid_type_error: "Nominal per unit harus berupa angka." })
      .int("Nominal per unit harus bilangan bulat Rupiah.")
      .min(
        DONATION_MIN_AMOUNT,
        `Nominal paket minimal Rp ${DONATION_MIN_AMOUNT.toLocaleString("id-ID")}.`,
      )
      .max(
        DONATION_MAX_AMOUNT,
        `Nominal paket maksimal Rp ${DONATION_MAX_AMOUNT.toLocaleString("id-ID")}.`,
      ),
    sortOrder: z.coerce.number().int().min(0).max(100).default(0),
    isActive: z.boolean().default(true),
  })
  .strict();

export type ProgramPackageInput = z.infer<typeof programPackageInputSchema>;

export const programPackagesListSchema = z
  .array(programPackageInputSchema)
  .max(PACKAGE_MAX_COUNT_PER_PROGRAM, `Maksimal ${PACKAGE_MAX_COUNT_PER_PROGRAM} paket per program.`);

export interface ProgramPackageSnapshot {
  id: string;
  title: string;
  unitLabel: string;
  unitAmount: string;
  quantity: number;
  totalAmount: string;
}

/** Hitung total nominal paket donasi dengan aritmetika BigInt presisi tanpa pembulatan Float. */
export function calculatePackageAmount(
  unitAmount: MoneyCentInput,
  quantity: number,
):
  | { ok: true; totalAmount: number; totalCents: bigint; unitAmountStr: string }
  | { ok: false; message: string } {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > PACKAGE_MAX_QUANTITY) {
    return {
      ok: false,
      message: `Jumlah unit paket harus bilangan bulat 1–${PACKAGE_MAX_QUANTITY}.`,
    };
  }

  const unitCents = toMoneyCents(unitAmount);
  if (unitCents <= 0n || unitCents % 100n !== 0n) {
    return { ok: false, message: "Nominal unit paket tidak valid." };
  }

  const totalCents = unitCents * BigInt(quantity);
  const minCents = BigInt(DONATION_MIN_AMOUNT) * 100n;
  const maxCents = BigInt(DONATION_MAX_AMOUNT) * 100n;

  if (totalCents < minCents || totalCents > maxCents) {
    return {
      ok: false,
      message: `Total nominal paket harus antara Rp ${DONATION_MIN_AMOUNT.toLocaleString("id-ID")} dan Rp ${DONATION_MAX_AMOUNT.toLocaleString("id-ID")}.`,
    };
  }

  return {
    ok: true,
    totalAmount: Number(totalCents / 100n),
    totalCents,
    unitAmountStr: formatMoneyCents(unitCents),
  };
}

export function parsePackagesJson(raw: unknown):
  | { ok: true; packages: ProgramPackageInput[] | undefined }
  | { ok: false; message: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, packages: undefined };
  }
  let decoded: unknown = raw;
  if (typeof raw === "string") {
    try {
      decoded = JSON.parse(raw);
    } catch {
      return { ok: false, message: "Format data paket donasi tidak valid." };
    }
  }
  const parsed = programPackagesListSchema.safeParse(decoded);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Data paket donasi tidak valid.",
    };
  }
  return {
    ok: true,
    packages: parsed.data.map((pkg, idx) => ({ ...pkg, sortOrder: idx })),
  };
}
