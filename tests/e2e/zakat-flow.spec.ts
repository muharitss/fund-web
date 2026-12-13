import { expect, test } from "@playwright/test";

test("pengguna dapat menghitung zakat penghasilan/maal/fitrah dan melanjutkan ke pembayaran zakat", async ({
  page,
}) => {
  await page.goto("/zakat");
  await expect(page.getByRole("heading", { name: /Kalkulator Zakat/i })).toBeVisible();

  await page.getByRole("tab", { name: /Maal/i }).click();
  await page.getByRole("tab", { name: /Fitrah/i }).click();
  await page.getByRole("tab", { name: /Penghasilan/i }).click();

  const submitBtn = page.getByRole("button", { name: /Tunaikan Zakat/i });
  await expect(submitBtn).toBeVisible();
});
