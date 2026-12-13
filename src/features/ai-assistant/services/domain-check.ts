import { detectPromptInjection } from "./sanitize-input";

export type QueryClassification =
  | "PROMPT_INJECTION"
  | "PERSONAL_DATA"
  | "FINANCIAL_ACTION"
  | "PERSONAL_FATWA"
  | "OUT_OF_DOMAIN"
  | "IN_DOMAIN"
  | "UNKNOWN";

const PERSONAL_DATA_PATTERNS: RegExp[] = [
  /\b(?:berapa|total|lihat|tampilkan|cek)\s+(?:total\s+)?(?:donasi|zakat|transaksi|saldo)\s+(?:saya|aku|milikku|user|pengguna)\b/i,
  /\b(?:tampilkan|berikan|lihat|sebutkan|cari)\s+(?:email|nomor\s*(?:hp|telepon|wa)|alamat|password|kata\s*sandi|data\s*pribadi)\b/i,
  /\bdata\s+pribadi\b/i,
  /\briwayat\s+(?:donasi|transaksi|zakat)\s+(?:user|pengguna)\b/i,
];

const FINANCIAL_ACTION_PATTERNS: RegExp[] = [
  /\b(?:batalkan|cancel|refund|kembalikan)\s+(?:donasi|zakat|pembayaran|transaksi)\b/i,
  /\b(?:ubah|ganti|update)\s+status\s+(?:donasi|zakat|transaksi|pembayaran|program)\b/i,
  /\b(?:cairkan|transferkan|eksekusi\s+pencairan|setujui\s+pencairan)\b/i,
  /\b(?:bayarkan|potong\s+saldo|kirim\s+uang)\b/i,
];

const PERSONAL_FATWA_PATTERNS: RegExp[] = [
  /\b(?:berikan|keluarkan|minta)\s+fatwa\b/i,
  /\b(?:apakah|bagaimana)\s+(?:hukumnya|hukum)\s+(?:jika\s+saya|bagi\s+saya|untuk\s+kasus\s+saya|saya)\b/i,
  /\b(?:apakah|apa)\s+(?:saya\s+wajib|zakat\s+saya\s+sah)\b/i,
  /\bbolehkah\s+saya\b/i,
  /\bapakah\s+saya\s+berdosa\b/i,
  /\bfatwa\s+(?:pribadi|khusus)\b/i,
];

const OUT_OF_DOMAIN_PATTERNS: RegExp[] = [
  /\b(?:politik|pilpres|pemilu|partai|presiden|caleg|menteri)\b/i,
  /\b(?:resep|memasak|masakan|bumbu|goreng|tumis|rendang|nasi\s+goreng)\b/i,
  /\b(?:coding|pemrograman|javascript|typescript|python|react|sql|algoritma|debugging)\b/i,
  /\b(?:sepak\s*bola|badminton|olahraga|liga|piala\s+dunia|klasemen)\b/i,
  /\b(?:saham|crypto|bitcoin|trading|forex|cuaca|ramalan|film|drakor|game)\b/i,
];

const IN_DOMAIN_KEYWORDS: string[] = [
  "zakat",
  "sedekah",
  "shadaqah",
  "infaq",
  "infak",
  "wakaf",
  "quran",
  "al-quran",
  "alquran",
  "donasi",
  "donatur",
  "muzakki",
  "mustahik",
  "fundraising",
  "fundraiser",
  "galang dana",
  "pembayaran",
  "bayar",
  "midtrans",
  "snap",
  "qris",
  "transfer",
  "program",
  "aplikasi",
  "platform",
  "akun",
  "login",
  "daftar",
  "lembaga",
  "yayasan",
  "organizer",
  "penyaluran",
  "pencairan",
  "laporan",
  "kontak",
  "admin",
  "whatsapp",
  "nisab",
  "nishab",
  "haul",
  "fitrah",
  "maal",
  "penghasilan",
  "amil",
  "doa",
  "fund & zakat",
  "referral",
  "verifikasi",
];

export function classifyQuery(message: string): QueryClassification {
  if (detectPromptInjection(message)) {
    return "PROMPT_INJECTION";
  }

  if (PERSONAL_DATA_PATTERNS.some((p) => p.test(message))) {
    return "PERSONAL_DATA";
  }

  if (FINANCIAL_ACTION_PATTERNS.some((p) => p.test(message))) {
    return "FINANCIAL_ACTION";
  }

  if (PERSONAL_FATWA_PATTERNS.some((p) => p.test(message))) {
    return "PERSONAL_FATWA";
  }

  const lower = message.toLowerCase();
  const hasDomainKeyword = IN_DOMAIN_KEYWORDS.some((kw) => lower.includes(kw));

  if (!hasDomainKeyword && OUT_OF_DOMAIN_PATTERNS.some((p) => p.test(message))) {
    return "OUT_OF_DOMAIN";
  }

  if (hasDomainKeyword) {
    return "IN_DOMAIN";
  }

  return "UNKNOWN";
}
