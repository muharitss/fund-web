import { PrismaClient } from "@prisma/client";
import { verifyFinancialInvariants } from "../src/features/ledger/services/verify-invariants";

async function main() {
  const prisma = new PrismaClient();
  try {
    const report = await verifyFinancialInvariants(prisma);
    for (const check of report.checks) {
      const tag = check.passed ? "LULUS" : "GAGAL";
      console.log(`[${tag}] Invarian ${check.id}: ${check.name}`);
      for (const violation of check.violations) {
        console.error(`  - ${violation}`);
      }
    }

    if (!report.passed) {
      console.error("\nVerifikasi invarian keuangan GAGAL.");
      process.exitCode = 1;
      return;
    }

    console.log(`\nSeluruh ${report.checks.length} invarian keuangan LULUS.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Gagal menjalankan verifikasi keuangan:", error);
  process.exit(1);
});
