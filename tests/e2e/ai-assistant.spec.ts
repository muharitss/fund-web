import { expect, test } from "@playwright/test";

test("AI Assistant menjawab pertanyaan domain dan menolak di luar domain (mock)", async ({
  page,
}) => {
  await page.route("**/api/ai/chat", async (route) => {
    const body = route.request().postDataJSON() as { message?: string };
    const isOutOfDomain = /politik|cuaca|bola/i.test(body.message ?? "");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        isOutOfDomain
          ? {
              status: "OUT_OF_DOMAIN",
              answer: "Maaf, asisten hanya melayani topik zakat, donasi, dan aplikasi Fund & Zakat.",
              sources: [],
            }
          : {
              status: "ANSWERED",
              answer: "Anda dapat berdonasi tanpa login melalui halaman Program.",
              sources: [{ id: "kb1", title: "Cara Berdonasi Tanpa Login", sourceReference: "Panduan" }],
            },
      ),
    });
  });

  await page.goto("/");
  const fab = page.getByRole("button", { name: /Buka pilihan Tanya AI atau WhatsApp/i });
  if (await fab.count()) {
    await fab.click();
    const waLink = page.getByRole("menuitem", { name: /Chat WhatsApp/i });
    await expect(waLink).toHaveAttribute("href", /https:\/\/wa\.me\/6283132212944/);
    await page.getByRole("menuitem", { name: /Tanya AI/i }).click();
    await page.getByRole("textbox").fill("Bagaimana cara donasi?");
    await page.getByRole("button", { name: /Kirim/i }).click();
    await expect(page.getByText(/berdonasi tanpa login/i)).toBeVisible();

    await page.getByRole("textbox").fill("Siapa pemenang bola kemarin?");
    await page.getByRole("button", { name: /Kirim/i }).click();
    await expect(page.getByText(/hanya melayani topik/i)).toBeVisible();
  }
});
