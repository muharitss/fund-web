import type { Prisma, PrismaClient } from "@prisma/client";
import { isProductionEnv } from "./helpers";

export const DEMO_SITE_SETTINGS: Array<{
  key: string;
  value: Prisma.InputJsonValue;
}> = [
  { key: "org.name", value: "Lembaga Demo Fund & Zakat" },
  {
    key: "org.description",
    value:
      "Lembaga contoh fiktif untuk demonstrasi platform penghimpunan dan penyaluran donasi, sedekah, wakaf, serta zakat.",
  },
  { key: "org.logoUrl", value: "/images/seed/logo-demo.svg" },
  {
    key: "org.address",
    value: "Jl. Contoh Filantropi No. 10, Kota Contoh (Alamat Demo Fiktif)",
  },
  // Kosongkan nomor WhatsApp contoh agar tombol WhatsApp tidak mengarah ke nomor pihak nyata.
  { key: "contact.whatsapp", value: "" },
  { key: "contact.email", value: "kontak@demo.fundzakat.test" },
  { key: "contact.website", value: "https://example.com/fund-zakat-demo" },
  { key: "social.instagram", value: "https://example.com/instagram-demo" },
  { key: "social.facebook", value: "https://example.com/facebook-demo" },
  { key: "social.youtube", value: "" },
  { key: "social.tiktok", value: "" },
  {
    key: "legal.items",
    value: [
      {
        label: "Nomor izin operasional (CONTOH)",
        number: "CONTOH-DEMO-001",
        isPlaceholder: true,
      },
      {
        label: "Nomor registrasi lembaga (CONTOH)",
        number: "CONTOH-DEMO-002",
        isPlaceholder: true,
      },
    ],
  },
];

export async function seedSiteSettings(
  prisma: PrismaClient,
  adminId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (isProductionEnv(env)) {
    return;
  }

  for (const setting of DEMO_SITE_SETTINGS) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      update: {
        value: setting.value,
        updatedById: adminId,
      },
      create: {
        key: setting.key,
        value: setting.value,
        updatedById: adminId,
      },
    });
  }
}
