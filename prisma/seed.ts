import { PrismaClient } from "@prisma/client";
import { runSeed } from "./seed/index";
import { assertSeedAllowed } from "./seed/helpers";

async function main() {
  assertSeedAllowed();
  const prisma = new PrismaClient();
  try {
    await runSeed(prisma);
    console.info("Seed lengkap Phase 9 selesai dan invarian keuangan terverifikasi.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Gagal menjalankan seed:", error);
  process.exit(1);
});
