import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";

test("alur lengkap fundraiser: daftar -> approve admin -> bagikan tautan -> donasi teratribusi", async ({
  page,
  browser,
}) => {
  const uniqueEmail = `e2e.fundraiser.${Date.now()}@demo.fundzakat.test`;
  const adminContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const guestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });

  try {
    // 1. User baru mendaftar akun
    await page.goto("/daftar");
    await page.getByLabel(/Nama Lengkap/i).fill("Relawan E2E");
    await page.getByLabel(/^Email/i).fill(uniqueEmail);
    await page.getByLabel(/^Password/i).fill("Password123");
    await page.getByLabel(/Konfirmasi Password/i).fill("Password123");
    await page.getByRole("button", { name: /Daftar/i }).click();
    await expect(page).toHaveURL(/\/akun/);

    // 2. Ajukan pendaftaran fundraiser
    await page.goto("/akun/fundraiser");
    await page
      .getByLabel(/Motivasi Bergabung/i)
      .fill("Saya ingin membantu menyebarkan program kebaikan ke komunitas sekitar.");
    await page.getByRole("button", { name: /Kirim Pengajuan Fundraiser/i }).click();
    await expect(page.getByText(/Menunggu Review/i)).toBeVisible();

    // 3. Admin menyetujui pengajuan di desktop
    const adminPage = await adminContext.newPage();
    await loginAs(adminPage, "admin@demo.fundzakat.test");
    await adminPage.goto(`/admin/fundraiser?q=${encodeURIComponent(uniqueEmail)}`);
    await expect(adminPage.getByText(uniqueEmail)).toBeVisible();
    await adminPage.getByRole("button", { name: /Setujui/i }).first().click();
    await expect(adminPage.getByText(/Disetujui/i).first()).toBeVisible();

    // 4. Fundraiser membuat tautan referral program
    await page.reload();
    await expect(page.getByRole("heading", { name: /Buat Tautan Program/i })).toBeVisible();
    await page.getByRole("button", { name: /Buat Tautan Referral/i }).click();
    const campaignLink = page.getByRole("link", { name: /Lihat Halaman/i }).first();
    await expect(campaignLink).toBeVisible();
    const campaignPath = await campaignLink.getAttribute("href");
    expect(campaignPath).toMatch(/^\/program\/.+\/f\/.+/);

    // 5. Guest membuka tautan kampanye personal, tracking referral tercatat, lalu donasi PAID (mock)
    const guestPage = await guestContext.newPage();
    const trackPromise = guestPage.waitForResponse(
      (res) => res.url().includes("/api/referrals/track") && res.request().method() === "POST",
    );
    await guestPage.goto(campaignPath!);
    const trackRes = await trackPromise;
    expect(trackRes.status()).toBe(200);
    expect(await trackRes.json()).toMatchObject({ tracked: true });

    await guestPage.getByRole("link", { name: /Donasi lewat kampanye ini/i }).click();
    await expect(guestPage).toHaveURL(/\/donasi\/.+/);
    await guestPage.getByRole("button", { name: /Rp 50\.000/i }).click();
    await guestPage.getByLabel(/Nama Lengkap/i).fill("Donatur Referral E2E");
    await guestPage.getByLabel(/Email/i).fill(`donatur.ref.${Date.now()}@demo.fundzakat.test`);
    await guestPage.getByRole("button", { name: /Lanjut Pembayaran/i }).click();

    await expect(guestPage).toHaveURL(/\/donasi\/status\/DON-/);
    const simPaid = guestPage.getByRole("button", { name: /Simulasi.*PAID|Berhasil/i });
    await expect(simPaid.first()).toBeVisible();
    await simPaid.first().click();
    await expect(guestPage.getByText(/Jazakumullahu Khairan|Berhasil/i)).toBeVisible();

    // 6. Dashboard fundraiser menampilkan donasi teratribusi
    await page.reload();
    await expect(page.getByText(/Rp 50\.000/i).first()).toBeVisible();
    await expect(page.getByText(/1 donatur/i).first()).toBeVisible();
  } finally {
    await adminContext.close();
    await guestContext.close();
  }
});
