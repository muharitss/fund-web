import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";

test("admin dapat mengakses dashboard moderasi program dan doa", async ({
  page,
}) => {
  await loginAs(page, "admin@demo.fundzakat.test");
  await page.goto("/admin/program");
  await expect(page.getByText(/Pengajuan Ruang Baca/i)).toBeVisible();

  await page.goto("/admin/doa");
  await expect(page.getByRole("heading", { name: /Moderasi Doa/i })).toBeVisible();
});
