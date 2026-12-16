import type { FidyahKafaratType, ZakatAsnaf, ZakatType } from "@prisma/client";

export const ZAKAT_TYPE_LABELS: Record<ZakatType, string> = {
  INCOME: "Zakat Penghasilan",
  MAAL: "Zakat Maal",
  FITRAH: "Zakat Fitrah",
  GOLD_SILVER: "Zakat Emas & Perak",
  TRADE: "Zakat Perdagangan",
  INVESTMENT: "Zakat Investasi",
  AGRICULTURE: "Zakat Pertanian",
};

export const ZAKAT_TAB_SHORT_LABELS: Record<ZakatType, string> = {
  INCOME: "Penghasilan",
  MAAL: "Maal",
  FITRAH: "Fitrah",
  GOLD_SILVER: "Emas & Perak",
  TRADE: "Perdagangan",
  INVESTMENT: "Investasi",
  AGRICULTURE: "Pertanian",
};

export const FIDYAH_KAFARAT_LABELS: Record<FidyahKafaratType, string> = {
  FIDYAH: "Fidyah",
  KAFARAT: "Kafarat",
};

export const ZAKAT_ASNAF_INFO: Record<
  ZakatAsnaf,
  { label: string; description: string }
> = {
  FAKIR: {
    label: "Fakir",
    description: "Orang yang hampir tidak memiliki apa-apa dan tidak mampu memenuhi kebutuhan dasar.",
  },
  MISKIN: {
    label: "Miskin",
    description: "Orang yang memiliki penghasilan namun belum mencukupi kebutuhan dasar.",
  },
  AMIL: {
    label: "Amil",
    description: "Pengelola penghimpunan dan penyaluran zakat sesuai ketentuan syariah.",
  },
  MUALLAF: {
    label: "Muallaf",
    description: "Orang yang baru memeluk Islam atau yang perlu dikuatkan hatinya terhadap Islam.",
  },
  RIQAB: {
    label: "Riqab",
    description: "Hamba sahaya atau korban perbudakan/penindasan yang membutuhkan pembebasan.",
  },
  GHARIMIN: {
    label: "Gharimin",
    description: "Orang yang terlilit utang untuk kebutuhan mendesak atau kemaslahatan umum.",
  },
  FISABILILLAH: {
    label: "Fisabilillah",
    description: "Pejuang di jalan Allah dalam dakwah, pendidikan, dan kemaslahatan umat.",
  },
  IBNU_SABIL: {
    label: "Ibnu Sabil",
    description: "Musafir yang kehabisan bekal dalam perjalanan yang dibenarkan syariat.",
  },
};

export const ZAKAT_ASNAF_ORDER: ZakatAsnaf[] = [
  "FAKIR",
  "MISKIN",
  "AMIL",
  "MUALLAF",
  "RIQAB",
  "GHARIMIN",
  "FISABILILLAH",
  "IBNU_SABIL",
];

export const ZAKAT_INPUT_MAX_AMOUNT = 1_000_000_000_000;
export const ZAKAT_MAX_PERSON_COUNT = 1000;
export const ZAKAT_MAX_GRAMS = 1_000_000;
export const ZAKAT_MAX_HARVEST_KG = 10_000_000;
export const FIDYAH_MAX_DAYS = 365;
export const KAFARAT_MAX_MEALS = 1000;

export const ZAKAT_DISCLAIMER =
  "Hasil adalah estimasi. Konsultasikan dengan lembaga/amil untuk kasus khusus.";

export const FIDYAH_DISCLAIMER =
  "Perhitungan adalah estimasi berdasarkan ketetapan lembaga. Untuk kasus fikih khusus (seperti pelanggaran berat kafarat), konsultasikan terlebih dahulu dengan ulama atau amil resmi.";
