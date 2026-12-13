import { describe, expect, it } from "vitest";
import { assertTestDatabaseUrl } from "../helpers/db";

describe("penjaga DATABASE_URL_TEST", () => {
  it("menolak URL kosong, tidak valid, atau database non-test/production", () => {
    expect(() => assertTestDatabaseUrl(undefined)).toThrow(/wajib diisi/);
    expect(() => assertTestDatabaseUrl("not-a-url")).toThrow(/valid/);
    expect(() =>
      assertTestDatabaseUrl("postgresql://postgres:postgres@localhost:5432/fund_zakat"),
    ).toThrow(/non-test/);
    expect(() =>
      assertTestDatabaseUrl(
        "postgresql://postgres:postgres@localhost:5432/fund_zakat_prod_test",
      ),
    ).toThrow(/non-test/);
  });

  it("mengizinkan database PostgreSQL yang jelas bernama test", () => {
    expect(
      assertTestDatabaseUrl(
        "postgresql://postgres:postgres@localhost:5433/fund_zakat_test?schema=public",
      ),
    ).toContain("fund_zakat_test");
  });
});
