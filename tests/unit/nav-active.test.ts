import { describe, expect, it } from "vitest";
import {
  BOTTOM_NAV_ITEMS,
  isNavItemActive,
  shouldHideBottomNav,
} from "@/config/navigation";

describe("navigation rules", () => {
  it("contains exactly 4 bottom navigation items", () => {
    expect(BOTTOM_NAV_ITEMS).toHaveLength(4);
    expect(BOTTOM_NAV_ITEMS.map((item) => item.href)).toEqual([
      "/",
      "/program",
      "/kabar",
      "/akun",
    ]);
  });

  it("matches active routes including nested paths except root", () => {
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("/program", "/")).toBe(false);
    expect(isNavItemActive("/program", "/program")).toBe(true);
    expect(isNavItemActive("/program/wakaf-sumur", "/program")).toBe(true);
    expect(isNavItemActive("/kabar/artikel-satu", "/kabar")).toBe(true);
    expect(isNavItemActive("/akun/riwayat", "/akun")).toBe(true);
  });

  it("hides bottom navigation on auth and donation checkout routes", () => {
    expect(shouldHideBottomNav("/masuk")).toBe(true);
    expect(shouldHideBottomNav("/daftar")).toBe(true);
    expect(shouldHideBottomNav("/lupa-password")).toBe(true);
    expect(shouldHideBottomNav("/donasi/prog-123")).toBe(true);
    expect(shouldHideBottomNav("/donasi/status/ORD-1")).toBe(true);
    expect(shouldHideBottomNav("/program")).toBe(false);
    expect(shouldHideBottomNav("/")).toBe(false);
  });
});
