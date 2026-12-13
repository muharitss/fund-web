const STOP_WORDS = new Set([
  "yang",
  "dan",
  "di",
  "ke",
  "dari",
  "untuk",
  "pada",
  "dengan",
  "atau",
  "ini",
  "itu",
  "adalah",
  "apa",
  "bagaimana",
  "kapan",
  "dimana",
  "siapa",
  "mengapa",
  "kenapa",
  "berapa",
  "apakah",
  "bisakah",
  "boleh",
  "saya",
  "aku",
  "kami",
  "kita",
  "anda",
  "kamu",
  "nya",
  "ya",
  "tidak",
  "bisa",
  "cara",
  "tolong",
  "mohon",
  "tentang",
  "seputar",
  "jika",
  "kalau",
  "the",
  "is",
  "are",
  "what",
  "how",
  "to",
  "in",
  "of",
  "for",
]);

const ZAKAT_CALC_KEYWORDS = [
  "nisab",
  "nishab",
  "tarif",
  "persen",
  "fitrah",
  "emas",
  "beras",
  "penghasilan",
  "maal",
  "mal",
  "kalkulator",
  "hitung zakat",
  "menghitung zakat",
  "2.5",
  "2,5",
];

export function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeQuery(input: string): string[] {
  const normalized = normalizeQuery(input);
  if (!normalized) return [];

  const seen = new Set<string>();
  const tokens: string[] = [];

  for (const raw of normalized.split(" ")) {
    if (raw.length < 2 || STOP_WORDS.has(raw) || seen.has(raw)) continue;
    seen.add(raw);
    tokens.push(raw);
  }

  return tokens;
}

export function isZakatCalculationQuery(query: string): boolean {
  const lower = query.toLowerCase();
  return ZAKAT_CALC_KEYWORDS.some((kw) => lower.includes(kw));
}
