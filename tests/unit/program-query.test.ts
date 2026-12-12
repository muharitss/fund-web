import { ProgramCategoryType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { parseProgramQuery } from "@/lib/validations/program-query";

describe("program query validation", () => {
  it("parses valid query params accurately", () => {
    const parsed = parseProgramQuery({
      q: "mushaf",
      kategori: "AL_QURAN",
      status: "selesai",
      urut: "terbanyak",
      halaman: "3",
    });

    expect(parsed).toEqual({
      q: "mushaf",
      kategori: ProgramCategoryType.AL_QURAN,
      status: "selesai",
      urut: "terbanyak",
      halaman: 3,
    });
  });

  it("falls back gracefully on invalid params without throwing", () => {
    const parsed = parseProgramQuery({
      kategori: "INVALID_CAT",
      status: "draft",
      urut: "random",
      halaman: "-5",
    });

    expect(parsed).toEqual({
      q: undefined,
      kategori: undefined,
      status: "aktif",
      urut: "terbaru",
      halaman: 1,
    });
  });

  it("handles array values safely", () => {
    const parsed = parseProgramQuery({
      q: ["wakaf", "lain"],
      halaman: ["2", "9"],
    });

    expect(parsed.q).toBe("wakaf");
    expect(parsed.halaman).toBe(2);
  });
});
