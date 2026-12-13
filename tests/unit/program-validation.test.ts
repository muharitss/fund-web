import { describe, expect, it } from "vitest";
import {
  saveProgramSchema,
  stripHtmlToText,
  validateProgramForSubmission,
} from "@/lib/validations/program";

const VALID_DESC = `<p>${"Penjelasan lengkap program filantropi Islam untuk membantu masyarakat membutuhkan secara terstruktur. ".repeat(2)}</p>`;

describe("validasi program", () => {
  it("menerima payload program valid dan menolak endDate sebelum startDate", () => {
    const ok = saveProgramSchema.safeParse({
      title: "Program Pengadaan Mushaf Belajar",
      categoryId: "cat_1",
      summary: "Ringkasan program minimal dua puluh karakter.",
      description: VALID_DESC,
      targetAmount: 25_000_000,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    });
    expect(ok.success).toBe(true);

    const invalidDates = saveProgramSchema.safeParse({
      title: "Program Pengadaan Mushaf Belajar",
      categoryId: "cat_1",
      summary: "Ringkasan program minimal dua puluh karakter.",
      description: VALID_DESC,
      targetAmount: 25_000_000,
      startDate: "2026-12-31",
      endDate: "2026-12-01",
    });
    expect(invalidDates.success).toBe(false);
  });

  it("menolak field tambahan (strict) dan target di luar batas", () => {
    const extra = saveProgramSchema.safeParse({
      title: "Program Pengadaan Mushaf Belajar",
      categoryId: "cat_1",
      summary: "Ringkasan program minimal dua puluh karakter.",
      description: VALID_DESC,
      targetAmount: 100,
      startDate: "2026-12-01",
      status: "ACTIVE",
    });
    expect(extra.success).toBe(false);
  });

  it("memvalidasi kelengkapan program sebelum diajukan review", () => {
    expect(stripHtmlToText("<p>Halo&nbsp;<b>Dunia</b></p>")).toBe("Halo Dunia");
    expect(
      validateProgramForSubmission({
        coverImageUrl: "",
        description: "<p>terlalu pendek</p>",
        targetAmount: 1000,
      }),
    ).toHaveLength(3);

    expect(
      validateProgramForSubmission({
        coverImageUrl: "/images/seed/program-sedekah.svg",
        description: VALID_DESC,
        targetAmount: 10_000_000,
      }),
    ).toEqual([]);
  });
});
