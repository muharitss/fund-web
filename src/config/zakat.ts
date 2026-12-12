import type { ZakatType } from "@prisma/client";

export const ZAKAT_TYPE_LABELS: Record<ZakatType, string> = {
  INCOME: "Zakat Penghasilan",
  MAAL: "Zakat Maal",
  FITRAH: "Zakat Fitrah",
};

export const ZAKAT_INPUT_MAX_AMOUNT = 1_000_000_000_000;
export const ZAKAT_MAX_PERSON_COUNT = 1000;

export const ZAKAT_DISCLAIMER =
  "Hasil adalah estimasi. Konsultasikan dengan lembaga/amil untuk kasus khusus.";
