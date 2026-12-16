import { describe, expect, it } from "vitest";
import { shouldStartNavigationProgress } from "@/components/shared/navigation-progress";

const CURRENT_HREF = "https://fundzakat.test/program?kategori=ZAKAT";

describe("shouldStartNavigationProgress", () => {
  it("mengembalikan true untuk tautan internal baru atau perubahan query string", () => {
    expect(
      shouldStartNavigationProgress({
        href: "/program/bantuan-quran",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(true);

    expect(
      shouldStartNavigationProgress({
        href: "/program?kategori=WAKAF",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(true);
  });

  it("mengembalikan false untuk URL yang sama persis atau hash-only", () => {
    expect(
      shouldStartNavigationProgress({
        href: "/program?kategori=ZAKAT",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "#ringkasan",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/program?kategori=ZAKAT#ringkasan",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(false);
  });

  it("mengembalikan false untuk origin eksternal, protokol non-http, dan endpoint /api/", () => {
    expect(
      shouldStartNavigationProgress({
        href: "https://wa.me/6281234567890",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "mailto:halo@fundzakat.test",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "tel:+6281234567890",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/api/receipts/ORD-123",
        currentHref: CURRENT_HREF,
        button: 0,
      }),
    ).toBe(false);
  });

  it("mengembalikan false untuk target baru, download, modifier keys, defaultPrevented, atau klik non-kiri", () => {
    expect(
      shouldStartNavigationProgress({
        href: "/kabar",
        currentHref: CURRENT_HREF,
        target: "_blank",
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/kabar",
        currentHref: CURRENT_HREF,
        download: true,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/kabar",
        currentHref: CURRENT_HREF,
        metaKey: true,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/kabar",
        currentHref: CURRENT_HREF,
        ctrlKey: true,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/kabar",
        currentHref: CURRENT_HREF,
        shiftKey: true,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/kabar",
        currentHref: CURRENT_HREF,
        altKey: true,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/kabar",
        currentHref: CURRENT_HREF,
        defaultPrevented: true,
        button: 0,
      }),
    ).toBe(false);

    expect(
      shouldStartNavigationProgress({
        href: "/kabar",
        currentHref: CURRENT_HREF,
        button: 1,
      }),
    ).toBe(false);
  });
});
