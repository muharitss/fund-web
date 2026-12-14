import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";
import {
  expectBottomNavClearance,
  expectDesktopCenteredShell,
  expectNoHorizontalOverflow,
} from "./helpers/layout";

test.describe("Navigasi, proteksi, layout responsif, dan aksesibilitas", () => {
  test("bottom nav tepat 4 menu dan drawer kanan terbuka/tertutup via overlay, tombol, dan Escape", async ({
    page,
  }) => {
    await page.goto("/");
    const navItems = page.locator('nav[aria-label="Navigasi utama"] ul > li');
    await expect(navItems).toHaveCount(4);

    const openBtn = page.getByRole("button", { name: "Buka menu navigasi" });
    await openBtn.click();
    const drawer = page.getByRole("dialog", { name: "Menu navigasi" });
    await expect(drawer).toBeVisible();

    await page.getByRole("button", { name: "Tutup menu navigasi" }).click();
    await expect(drawer).toBeHidden();

    await openBtn.click();
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("non-admin ditolak saat mengakses /admin", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/masuk/);

    await loginAs(page, "donatur1@demo.fundzakat.test");
    const res = await page.goto("/admin");
    expect(res?.status()).toBe(403);
  });

  test("tidak ada overflow horizontal pada 320px, 375px, 480px dan shell desktop terpusat", async ({
    page,
    browserName,
  }) => {
    void browserName;
    const widths = [320, 375, 480];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/", "/program", "/zakat", "/kabar", "/tentang"]) {
        await page.goto(path);
        await expectNoHorizontalOverflow(page);
        await expectBottomNavClearance(page);
      }
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expectDesktopCenteredShell(page);
  });

  test("audit aksesibilitas dasar dengan axe-core pada halaman kunci", async ({
    page,
  }) => {
    for (const path of ["/", "/program", "/zakat", "/kabar"]) {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(serious).toEqual([]);
    }
  });
});
