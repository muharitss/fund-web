import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "@/lib/utils/csv";

describe("CSV escape & formula injection neutralization", () => {
  it("neutralizes cells starting with =, +, -, @, tab, and CR", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell("+cmd|' /C calc'!A0")).toBe(`"'+cmd|' /C calc'!A0"`);
    expect(escapeCsvCell("-1+1")).toBe(`"'-1+1"`);
    expect(escapeCsvCell("@SUM(1+1)")).toBe(`"'@SUM(1+1)"`);
    expect(escapeCsvCell("\t=1")).toBe(`"'\t=1"`);
    expect(escapeCsvCell("\r=1")).toBe(`"'\r=1"`);
  });

  it("escapes embedded double quotes and handles null/empty cleanly", () => {
    expect(escapeCsvCell('Program "Amanah"')).toBe(`"Program ""Amanah"""`);
    expect(escapeCsvCell(null)).toBe(`""`);
    expect(escapeCsvCell(undefined)).toBe(`""`);
    expect(escapeCsvCell(250000)).toBe(`"250000"`);
  });

  it("builds multi-line CSV safely", () => {
    const csv = buildCsv(["Program", "Nominal"], [["=1+1", "50000"]]);
    expect(csv).toBe(`"Program","Nominal"\n"'=1+1","50000"`);
  });
});
