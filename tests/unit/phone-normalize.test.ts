import { describe, expect, it } from "vitest";
import { normalizeIndonesianPhone } from "@/lib/validations/site-settings";

describe("Indonesian phone normalization", () => {
  it("normalizes 08, +62, and 62 formats to clean international digits", () => {
    expect(normalizeIndonesianPhone("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("6281234567890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("81234567890")).toBe("6281234567890");
  });

  it("rejects invalid or non-Indonesian numbers", () => {
    expect(normalizeIndonesianPhone("12345")).toBeNull();
    expect(normalizeIndonesianPhone("+1 555 010 9999")).toBeNull();
    expect(normalizeIndonesianPhone("")).toBeNull();
  });
});
