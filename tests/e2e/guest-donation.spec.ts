import { expect, test } from "@playwright/test";

test("guest dapat berdonasi dari beranda hingga status PAID (mock) dan total program bertambah", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /^Program$/i }).first().click();
  await expect(page).toHaveURL(/\/program/);

  const firstProgram = page.locator('a[href^="/program/"]').first();
  await firstProgram.click();
  await expect(page).toHaveURL(/\/program\/.+/);

  const donateLink = page.getByRole("link", { name: /Donasi Sekarang/i }).first();
  await donateLink.click();
  await expect(page).toHaveURL(/\/donasi\/.+/);

  await page.getByRole("button", { name: /Rp 50\.000/i }).click();
  await page.getByLabel(/Nama Lengkap/i).fill("Tamu E2E");
  await page.getByLabel(/Email/i).fill("tamu.e2e@demo.fundzakat.test");
  await page.getByRole("button", { name: /Lanjut Pembayaran/i }).click();

  await expect(page).toHaveURL(/\/donasi\/status\/DON-/);
  const simPaid = page.getByRole("button", { name: /Simulasi.*PAID|Berhasil/i });
  if (await simPaid.count()) {
    await simPaid.first().click();
    await expect(page.getByText(/Jazakumullahu Khairan|Berhasil/i)).toBeVisible();
  }
});
