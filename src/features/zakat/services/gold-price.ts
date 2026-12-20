import "server-only";
import { z } from "zod";

export const GOLD_PRICE_API_URL =
  "https://logam-mulia-api.iamutaki.workers.dev/api/prices/hargaemas-com";

const GOLD_PRICE_CACHE_TTL_MS = 30 * 60 * 1000;
const GOLD_PRICE_FETCH_TIMEOUT_MS = 4000;

export interface LiveGoldPriceInfo {
  pricePerGram: number;
  buybackPrice: number | null;
  materialType: string;
  recordedDate: string;
  fetchedAt: string;
  sourceName: string;
}

const priceItemSchema = z.object({
  material: z.string(),
  materialType: z.string(),
  weight: z.number(),
  weightUnit: z.string(),
  sellPrice: z.number(),
  buybackPrice: z.number().optional().nullable(),
  currency: z.string(),
  recordedDate: z.string(),
  displayName: z.string().optional().nullable(),
});

const priceResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(priceItemSchema),
  timestamp: z.string().optional(),
});

export function extractGoldPricePerGram(
  payload: unknown,
): LiveGoldPriceInfo | null {
  const parsed = priceResponseSchema.safeParse(payload);
  if (!parsed.success) {
    return null;
  }

  const candidates = parsed.data.data.filter(
    (item) =>
      item.material.trim().toLowerCase() === "gold" &&
      item.currency.trim().toUpperCase() === "IDR" &&
      item.weight === 1 &&
      item.weightUnit.trim().toLowerCase() === "gr" &&
      Number.isFinite(item.sellPrice) &&
      item.sellPrice > 0,
  );

  if (candidates.length === 0) {
    return null;
  }

  const selected =
    candidates.find(
      (item) => item.materialType.trim().toLowerCase() === "emas antam",
    ) ??
    candidates.find(
      (item) => item.materialType.trim().toLowerCase() === "antam",
    ) ??
    candidates[0];

  if (!selected) {
    return null;
  }

  const buybackPrice =
    typeof selected.buybackPrice === "number" &&
    Number.isFinite(selected.buybackPrice) &&
    selected.buybackPrice > 0
      ? Math.round(selected.buybackPrice)
      : null;

  return {
    pricePerGram: Math.round(selected.sellPrice),
    buybackPrice,
    materialType: selected.materialType,
    recordedDate: selected.recordedDate,
    fetchedAt: parsed.data.timestamp ?? new Date().toISOString(),
    sourceName: selected.displayName?.trim() || "Harga Emas.com",
  };
}

// shortcut: cache in-memory per instance (TTL 30 menit); pindah ke Redis/shared cache jika multi-instance butuh sinkronisasi harga ketat.
let cachedGoldPrice: { value: LiveGoldPriceInfo; expiresAt: number } | null =
  null;
let inflightGoldPrice: Promise<LiveGoldPriceInfo | null> | null = null;

export function resetGoldPriceCache(): void {
  cachedGoldPrice = null;
  inflightGoldPrice = null;
}

export interface FetchLiveGoldPriceOptions {
  bypassCache?: boolean;
  fetchImpl?: typeof fetch;
  now?: number;
}

export async function fetchLiveGoldPrice(
  options: FetchLiveGoldPriceOptions = {},
): Promise<LiveGoldPriceInfo | null> {
  const bypassCache = options.bypassCache ?? false;
  const useDefaultFetch = options.fetchImpl === undefined;
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now();

  if (useDefaultFetch && !bypassCache) {
    if (cachedGoldPrice && cachedGoldPrice.expiresAt > now) {
      return cachedGoldPrice.value;
    }
    if (inflightGoldPrice) {
      return inflightGoldPrice;
    }
  }

  const load = async (): Promise<LiveGoldPriceInfo | null> => {
    try {
      const response = await fetchImpl(GOLD_PRICE_API_URL, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(GOLD_PRICE_FETCH_TIMEOUT_MS),
        cache: "no-store",
      });

      if (!response.ok) {
        console.warn(
          `[zakat/gold-price] API mengembalikan status HTTP ${response.status}`,
        );
        return null;
      }

      const payload: unknown = await response.json();
      const extracted = extractGoldPricePerGram(payload);
      if (!extracted) {
        console.warn(
          "[zakat/gold-price] Payload API harga emas tidak valid atau tidak memuat item 1 gr IDR.",
        );
        return null;
      }

      if (useDefaultFetch && !bypassCache) {
        cachedGoldPrice = {
          value: extracted,
          expiresAt: (options.now ?? Date.now()) + GOLD_PRICE_CACHE_TTL_MS,
        };
      }
      return extracted;
    } catch (error) {
      console.warn(
        "[zakat/gold-price] Gagal mengambil harga emas live, fallback ke konfigurasi DB:",
        error instanceof Error ? error.message : String(error),
      );
      return null;
    }
  };

  if (useDefaultFetch && !bypassCache) {
    inflightGoldPrice = load().finally(() => {
      inflightGoldPrice = null;
    });
    return inflightGoldPrice;
  }

  return load();
}
