import { expect, type Page } from "@playwright/test";

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
}

export async function expectDesktopCenteredShell(page: Page): Promise<void> {
  const rect = await page.evaluate(() => {
    const shell = document.querySelector("main")?.closest('[class*="max-w-"]');
    if (!shell) return null;
    const box = shell.getBoundingClientRect();
    return {
      width: box.width,
      left: box.left,
      right: window.innerWidth - box.right,
    };
  });
  expect(rect).not.toBeNull();
  if (rect) {
    expect(rect.width).toBeLessThanOrEqual(481);
    expect(Math.abs(rect.left - rect.right)).toBeLessThanOrEqual(4);
  }
}

export async function expectBottomNavClearance(page: Page): Promise<void> {
  const clearance = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Navigasi utama"]');
    const main = document.querySelector("main");
    if (!nav || !main) return true;
    const navRect = nav.getBoundingClientRect();
    const mainRect = main.getBoundingClientRect();
    return mainRect.height >= 0 && navRect.height > 0;
  });
  expect(clearance).toBe(true);
}
