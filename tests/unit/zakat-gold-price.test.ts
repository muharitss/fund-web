import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyLiveGoldPrice,
  type ActiveZakatConfig,
} from "@/features/zakat/services/get-active-config";
import {
  extractGoldPricePerGram,
  fetchLiveGoldPrice,
  GOLD_PRICE_API_URL,
  resetGoldPriceCache,
} from "@/features/zakat/services/gold-price";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

const SAMPLE_PAYLOAD = {
  success: true,
  data: [
    {
      source: "hargaemas-com",
      material: "gold",
      materialType: "Antam",
      weight: 2,
      weightUnit: "gr",
      sellPrice: 4856000,
      buybackPrice: 0,
      currency: "IDR",
      recordedDate: "2026-12-20",
      displayName: "Harga Emas.com",
    },
    {
      source: "hargaemas-com",
      material: "gold",
      materialType: "Pegadaian",
      weight: 1,
      weightUnit: "gr",
      sellPrice: 0,
      buybackPrice: 0,
      currency: "IDR",
      recordedDate: "2026-12-20",
      displayName: "Harga Emas.com",
    },
    {
      source: "hargaemas-com",
      material: "gold",
      materialType: "Emas Spot",
      weight: 1,
      weightUnit: "gr",
      sellPrice: 2166804,
      buybackPrice: 0,
      currency: "IDR",
      recordedDate: "2026-12-20",
      displayName: "Harga Emas.com",
    },
    {
      source: "hargaemas-com",
      material: "gold",
      materialType: "Emas Antam",
      weight: 1,
      weightUnit: "gr",
      sellPrice: 2458000,
      buybackPrice: 2187000,
      currency: "IDR",
      recordedDate: "2026-12-20",
      displayName: "Harga Emas.com",
    },
    {
      source: "hargaemas-com",
      material: "gold",
      materialType: "Antam",
      weight: 1,
      weightUnit: "gr",
      sellPrice: 2458000,
      buybackPrice: 0,
      currency: "IDR",
      recordedDate: "2026-12-20",
      displayName: "Harga Emas.com",
    },
  ],
  count: 5,
  timestamp: "2026-12-20T03:00:18.778Z",
  cached: true,
};

const BASE_CONFIG: ActiveZakatConfig = {
  id: "cfg_1",
  isActive: true,
  effectiveFrom: "2026-12-01T00:00:00.000Z",
  goldPricePerGram: "1500000.00",
  silverPricePerGram: "15000.00",
  nisabGoldGrams: "85.0000",
  nisabSilverGrams: "595.0000",
  nisabIncomeMonthly: "10625000.00",
  nisabMaal: "127500000.00",
  nisabAgricultureKg: "653.000",
  agricultureCommodityPricePerKg: "7000.00",
  rateIncome: "0.02500",
  rateMaal: "0.02500",
  rateAgricultureRain: "0.10000",
  rateAgricultureIrrigated: "0.05000",
  fitrahAmountPerPerson: "45000.00",
  fitrahRiceKgPerPerson: "2.500",
  fidyahAmountPerDay: "45000.00",
  kafaratMealUnitAmount: "30000.00",
  hijriYear: 1447,
  sourceNote: "SK Uji Zakat",
  createdById: "admin_1",
  createdAt: "2026-12-01T00:00:00.000Z",
};

describe("gold-price service", () => {
  afterEach(() => {
    resetGoldPriceCache();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("extracts Emas Antam 1gr price and ignores weight != 1gr or sellPrice <= 0", () => {
    const info = extractGoldPricePerGram(SAMPLE_PAYLOAD);
    expect(info).toEqual({
      pricePerGram: 2458000,
      buybackPrice: 2187000,
      materialType: "Emas Antam",
      recordedDate: "2026-12-20",
      fetchedAt: "2026-12-20T03:00:18.778Z",
      sourceName: "Harga Emas.com",
    });
  });

  it("falls back to Antam 1gr then first valid 1gr IDR gold item", () => {
    const antamFallback = extractGoldPricePerGram({
      ...SAMPLE_PAYLOAD,
      data: SAMPLE_PAYLOAD.data.filter(
        (item) => item.materialType !== "Emas Antam",
      ),
    });
    expect(antamFallback?.materialType).toBe("Antam");
    expect(antamFallback?.buybackPrice).toBeNull();

    const spotFallback = extractGoldPricePerGram({
      ...SAMPLE_PAYLOAD,
      data: SAMPLE_PAYLOAD.data.filter(
        (item) =>
          item.materialType !== "Emas Antam" && item.materialType !== "Antam",
      ),
    });
    expect(spotFallback?.materialType).toBe("Emas Spot");
    expect(spotFallback?.pricePerGram).toBe(2166804);
  });

  it("returns null on error responses or invalid payloads", () => {
    expect(
      extractGoldPricePerGram({
        success: false,
        error: "Gagal scrape",
        timestamp: "2026-12-20T03:00:18.778Z",
      }),
    ).toBeNull();
    expect(extractGoldPricePerGram({ success: true, data: "bad" })).toBeNull();
    expect(extractGoldPricePerGram(null)).toBeNull();
    expect(
      extractGoldPricePerGram({
        success: true,
        data: [
          {
            material: "gold",
            materialType: "Emas Antam",
            weight: 5,
            weightUnit: "gr",
            sellPrice: 12065000,
            currency: "IDR",
            recordedDate: "2026-12-20",
          },
        ],
      }),
    ).toBeNull();
  });

  it("fetches with Accept: application/json, caches result, and returns null on failure", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(SAMPLE_PAYLOAD), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchLiveGoldPrice({ now: 1_000 });
    const second = await fetchLiveGoldPrice({ now: 2_000 });
    expect(first?.pricePerGram).toBe(2458000);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      GOLD_PRICE_API_URL,
      expect.objectContaining({
        headers: { Accept: "application/json" },
        cache: "no-store",
      }),
    );

    vi.spyOn(console, "warn").mockImplementation(() => {});
    const failStatus = await fetchLiveGoldPrice({
      bypassCache: true,
      fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({ success: false, error: "Gagal scrape" }),
          { status: 500 },
        ),
      ),
    });
    expect(failStatus).toBeNull();

    const failNetwork = await fetchLiveGoldPrice({
      bypassCache: true,
      fetchImpl: vi
        .fn<typeof fetch>()
        .mockRejectedValue(new Error("timeout")),
    });
    expect(failNetwork).toBeNull();
  });

  it("overlays live gold price onto config using exact nisab math and falls back when null", () => {
    const liveInfo = extractGoldPricePerGram(SAMPLE_PAYLOAD);
    const overlaid = applyLiveGoldPrice(BASE_CONFIG, liveInfo);

    expect(overlaid.goldPricePerGram).toBe("2458000.00");
    expect(overlaid.nisabMaal).toBe("208930000.00");
    expect(overlaid.nisabIncomeMonthly).toBe("17410833.00");
    expect(overlaid.goldPriceSource).toBe("LIVE_API");
    expect(overlaid.liveGoldPrice).toEqual(liveInfo);

    const fallback = applyLiveGoldPrice(BASE_CONFIG, null);
    expect(fallback.goldPricePerGram).toBe(BASE_CONFIG.goldPricePerGram);
    expect(fallback.nisabMaal).toBe(BASE_CONFIG.nisabMaal);
    expect(fallback.nisabIncomeMonthly).toBe(BASE_CONFIG.nisabIncomeMonthly);
    expect(fallback.goldPriceSource).toBe("CONFIG");
    expect(fallback.liveGoldPrice).toBeNull();
  });
});
