import { expect, test } from "@playwright/test";

test("pengguna baru dapat mendaftar akun dan langsung masuk ke /akun tanpa error 500", async ({
  page,
}) => {
  const uniqueEmail = `e2e.daftar.${Date.now()}@demo.fundzakat.test`;

  await page.goto("/daftar");
  await page.getByLabel(/Nama Lengkap/i).fill("Pendaftar E2E");
  await page.getByLabel(/^Email/i).fill(uniqueEmail);
  await page.getByLabel(/^Password/i).fill("Password123");
  await page.getByLabel(/Konfirmasi Password/i).fill("Password123");
  await page.getByRole("button", { name: /Daftar/i }).click();

  await expect(page).toHaveURL(/\/akun/);
  await expect(page.getByText(/Pendaftar E2E/i)).toBeVisible();
});

test("form daftar mempertahankan isian saat validasi password gagal", async ({
  page,
}) => {
  await page.goto("/daftar");
  await page.getByLabel(/Nama Lengkap/i).fill("Ahmad Fauzi");
  await page.getByLabel(/^Email/i).fill("ahmad@contoh.id");
  await page.getByLabel(/^Password/i).fill("PasswordTanpaAngka");
  await page.getByLabel(/Konfirmasi Password/i).fill("PasswordTanpaAngka");
  await page.getByRole("button", { name: /Daftar/i }).click();

  await expect(page.getByText(/Password harus mengandung angka/i)).toBeVisible();
  await expect(page.getByLabel(/Nama Lengkap/i)).toHaveValue("Ahmad Fauzi");
  await expect(page.getByLabel(/^Email/i)).toHaveValue("ahmad@contoh.id");
  await expect(page.getByLabel(/^Password/i)).toHaveValue("PasswordTanpaAngka");
  await expect(page.getByLabel(/Konfirmasi Password/i)).toHaveValue(
    "PasswordTanpaAngka",
  );
});
