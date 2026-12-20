import { expect, test } from "@playwright/test";

test("pengguna dapat menghitung zakat penghasilan/maal/fitrah dan melanjutkan ke pembayaran zakat", async ({
  page,
}) => {
  await page.goto("/zakat");
  await expect(page.getByRole("heading", { name: /Kalkulator Zakat/i })).toBeVisible();

  // Uji Zakat Penghasilan
  await page.getByLabel(/Penghasilan \/ Gaji per Bulan/i).fill("25000000");
  await expect(page.getByText("Wajib Zakat")).toBeVisible();

  // Uji Zakat Maal: nominal melebihi batas online Rp 100 jt menonaktifkan checkout
  await page.getByRole("tab", { name: /Maal/i }).click();
  await page.getByLabel(/Tabungan \/ Deposito/i).fill("5000000000");
  await page.getByLabel(/1 tahun hijriah \(haul\)/i).check();
  await expect(page.getByText(/melebihi batas transaksi online/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /Tunaikan Zakat/i })).toBeDisabled();

  // Uji Zakat Fitrah dan buka sheet checkout
  await page.getByRole("tab", { name: /Fitrah/i }).click();
  await page.getByLabel(/Jumlah Jiwa/i).fill("2");
  const submitBtn = page.getByRole("button", { name: /Tunaikan Zakat/i });
  await expect(submitBtn).toBeEnabled();
  await submitBtn.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByLabel(/Nama Muzakki/i)).toBeVisible();
});
