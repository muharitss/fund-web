import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";

test("user login melihat ringkasan dan riwayat donasi pada menu Akun", async ({
  page,
}) => {
  await loginAs(page, "donatur1@demo.fundzakat.test");
  await page.goto("/akun");
  await expect(page.getByText(/Ahmad Pratama/i)).toBeVisible();

  await page.goto("/akun/riwayat");
  await expect(page.getByText(/DEMO-20260101-DON/i).first()).toBeVisible();
});
