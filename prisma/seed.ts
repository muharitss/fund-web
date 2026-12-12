import { PrismaClient } from "@prisma/client";

async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PROD_SEED !== "true"
  ) {
    console.error(
      "Seed ditolak pada NODE_ENV=production. Set ALLOW_PROD_SEED=true jika benar-benar ingin menjalankan seed di production.",
    );
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    // Kerangka seed idempotent; data demo lengkap diisi pada Phase 9.
    console.info("Seed selesai (kerangka kosong, belum ada data yang diisi).");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Gagal menjalankan seed:", error);
  process.exit(1);
});
