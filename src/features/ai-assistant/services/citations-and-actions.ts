import type {
  AIAnswerStatus,
  AiChatCitation,
  AiChatSuggestedAction,
} from "@/lib/validations/ai-chat";
import type { RetrievedContextItem } from "./retrieve-context";

export const WHITELISTED_AI_ACTIONS = {
  ZAKAT: { label: "Kalkulator Zakat", href: "/zakat" },
  PROGRAMS: { label: "Jelajahi Program", href: "/program" },
  WAKAF: { label: "Program Wakaf", href: "/program?category=wakaf" },
  SEDEKAH: { label: "Program Sedekah", href: "/program?category=sedekah" },
  QURAN: { label: "Program Al-Qur'an", href: "/program?category=al-quran" },
  TRACK_DONATION: { label: "Lacak Donasi", href: "/donasi/lacak" },
  TRANSPARENCY: { label: "Transparansi Dana", href: "/transparansi" },
  ABOUT: { label: "Tentang Lembaga", href: "/tentang" },
  ACCOUNT: { label: "Akun Saya", href: "/akun" },
} as const;

const ALLOWED_ACTION_HREFS = new Set<string>(
  Object.values(WHITELISTED_AI_ACTIONS).map((a) => a.href),
);

/** Validasi URL sumber agar hanya protokol https:// yang diizinkan sebagai tautan aktif. */
export function sanitizeHttpsSourceUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Bangun daftar citation deterministik hanya dari hasil retrieveContext (bukan dari teks output LLM). */
export function buildDeterministicCitations(
  items: RetrievedContextItem[],
): AiChatCitation[] {
  const seen = new Set<string>();
  const citations: AiChatCitation[] = [];

  for (const item of items) {
    const key = `${item.id}::${item.title}`;
    if (seen.has(key)) continue;
    seen.add(key);

    citations.push({
      id: item.id,
      title: item.title,
      category: item.category,
      sourceReference: item.sourceReference,
      sourceUrl: sanitizeHttpsSourceUrl(item.sourceUrl),
    });
  }

  return citations;
}

/** Bangun tombol aksi cepat (action chips) yang hanya mengarah ke rute internal ter-whitelist. */
export function buildSuggestedActions(
  items: RetrievedContextItem[],
  query: string,
  status: AIAnswerStatus,
): AiChatSuggestedAction[] {
  if (
    status === "INVALID_INPUT" ||
    status === "OUT_OF_DOMAIN" ||
    status === "REFUSED"
  ) {
    if (status === "REFUSED" && /riwayat|donasi|zakat|transaksi/i.test(query)) {
      return [WHITELISTED_AI_ACTIONS.ACCOUNT, WHITELISTED_AI_ACTIONS.TRACK_DONATION];
    }
    return [];
  }

  const picked: AiChatSuggestedAction[] = [];
  const pushUnique = (action: AiChatSuggestedAction) => {
    if (!ALLOWED_ACTION_HREFS.has(action.href)) return;
    if (picked.some((p) => p.href === action.href)) return;
    if (picked.length < 3) picked.push(action);
  };

  const lower = query.toLowerCase();
  const categories = new Set(items.map((i) => i.category));

  if (categories.has("ZAKAT_CONFIG") || categories.has("ZAKAT") || /\b(zakat|nisab|fitrah|maal|haul)\b/.test(lower)) {
    pushUnique(WHITELISTED_AI_ACTIONS.ZAKAT);
  }
  if (categories.has("WAKAF") || /\bwakaf\b/.test(lower)) {
    pushUnique(WHITELISTED_AI_ACTIONS.WAKAF);
  }
  if (categories.has("SEDEKAH") || /\b(sedekah|infaq|infak)\b/.test(lower)) {
    pushUnique(WHITELISTED_AI_ACTIONS.SEDEKAH);
  }
  if (categories.has("QURAN") || /\b(quran|al-quran|alquran|tahfidz)\b/.test(lower)) {
    pushUnique(WHITELISTED_AI_ACTIONS.QURAN);
  }
  if (categories.has("PEMBAYARAN") || /\b(status|lacak|kwitansi|bsz|bayar|midtrans|qris)\b/.test(lower)) {
    pushUnique(WHITELISTED_AI_ACTIONS.TRACK_DONATION);
  }
  if (categories.has("LEMBAGA") || /\b(transparan|penyaluran|laporan|lembaga|amanah)\b/.test(lower)) {
    pushUnique(WHITELISTED_AI_ACTIONS.TRANSPARENCY);
  }
  if (categories.has("DONASI") || /\b(donasi|program|galang dana)\b/.test(lower)) {
    pushUnique(WHITELISTED_AI_ACTIONS.PROGRAMS);
  }
  if (status === "NO_CONTEXT" || status === "FATWA_REDIRECT") {
    pushUnique(WHITELISTED_AI_ACTIONS.ABOUT);
    pushUnique(WHITELISTED_AI_ACTIONS.PROGRAMS);
  }

  if (picked.length === 0 && status === "ANSWERED") {
    pushUnique(WHITELISTED_AI_ACTIONS.PROGRAMS);
    pushUnique(WHITELISTED_AI_ACTIONS.ZAKAT);
  }

  return picked;
}
