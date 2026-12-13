import { expect, type Page } from "@playwright/test";

export const E2E_DEMO_PASSWORD =
  process.env.SEED_DEMO_PASSWORD ?? "DemoFundZakat2026!";

export async function loginAs(
  page: Page,
  email: string,
  password: string = E2E_DEMO_PASSWORD,
): Promise<void> {
  await page.goto("/masuk");
  await page.getByLabel(/Email/i).fill(email);
  await page.getByLabel(/Password/i).fill(password);
  await page.getByRole("button", { name: /Masuk/i }).click();
  await expect(page).not.toHaveURL(/\/masuk/);
}
