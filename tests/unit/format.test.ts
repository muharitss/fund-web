import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatDate,
  formatRelativeTime,
  formatRupiah,
} from "@/lib/utils/format";

describe("format utilities", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });
  it("formats numbers, strings, and Decimal-like objects to Rupiah", () => {
    expect(formatRupiah(1250000)).toBe("Rp 1.250.000");
    expect(formatRupiah("50000.00")).toBe("Rp 50.000");
    expect(formatRupiah({ toString: () => "2500000" })).toBe("Rp 2.500.000");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(-15000)).toBe("-Rp 15.000");
    expect(formatRupiah("not-a-number")).toBe("Rp 0");
  });

  it("formats dates in Asia/Jakarta timezone", () => {
    // 2026-06-15 18:30 UTC == 2026-06-16 01:30 WIB (Asia/Jakarta, UTC+7)
    const utcDate = new Date("2026-06-15T18:30:00.000Z");
    expect(formatDate(utcDate, "short")).toContain("16");
    expect(formatDate(utcDate, "datetime")).toContain("WIB");
    expect(formatDate("invalid-date")).toBe("-");
  });

  it("formats relative time in Bahasa Indonesia", () => {
    const now = new Date("2026-06-15T12:00:00.000Z");
    expect(formatRelativeTime("2026-06-15T11:59:30.000Z", now)).toBe(
      "Baru saja",
    );
    expect(formatRelativeTime("2026-06-15T11:45:00.000Z", now)).toBe(
      "15 menit lalu",
    );
    expect(formatRelativeTime("2026-06-15T09:00:00.000Z", now)).toBe(
      "3 jam lalu",
    );
    expect(formatRelativeTime("2026-06-12T12:00:00.000Z", now)).toBe(
      "3 hari lalu",
    );
  });
});
