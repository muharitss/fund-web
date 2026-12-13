import { describe, expect, it } from "vitest";
import { parseArticleQuery } from "@/lib/validations/article-query";

describe("validasi query artikel", () => {
  it("menormalkan parameter pencarian, slug kategori, dan halaman", () => {
    expect(
      parseArticleQuery({
        q: "  edukasi zakat  ",
        kategori: "EDUKASI-ZAKAT",
        halaman: "2",
      }),
    ).toEqual({
      q: "edukasi zakat",
      kategori: "edukasi-zakat",
      halaman: 2,
    });
  });

  it("menggunakan nilai fallback aman untuk slug dan halaman tidak valid", () => {
    expect(
      parseArticleQuery({
        kategori: "invalid slug!!",
        halaman: "-5",
      }),
    ).toEqual({
      q: undefined,
      kategori: undefined,
      halaman: 1,
    });
  });
});
