import type { PrismaClient } from "@prisma/client";
import { verifyFinancialInvariants } from "../../src/features/ledger/services/verify-invariants";
import { seedAIKnowledge } from "./ai-knowledge";
import { seedArticles } from "./articles";
import { seedCategories } from "./categories";
import { seedDistributionsAndReports } from "./distributions";
import { seedDonations } from "./donations";
import { seedFundraisers } from "./fundraisers";
import {
  assertSeedAllowed,
  getSeedAnchorDate,
  isProductionEnv,
} from "./helpers";
import { seedPrayers } from "./prayers";
import { seedProgramUpdates } from "./program-updates";
import { seedPrograms } from "./programs";
import { seedSiteSettings } from "./site-settings";
import { seedUsers } from "./users";
import { seedWithdrawals } from "./withdrawals";
import { seedZakatConfig } from "./zakat-config";
import { seedZakatTransactions } from "./zakat-transactions";

export async function runSeed(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  assertSeedAllowed(env);

  const anchor = getSeedAnchorDate();

  // Urutan ketat: user -> kategori & program -> fundraiser -> donasi & doa -> zakat -> artikel & update -> pencairan -> penyaluran & laporan -> AI KB -> site settings
  const users = await seedUsers(prisma, anchor);
  const categoryIds = await seedCategories(prisma);
  const programs = await seedPrograms(prisma, anchor, categoryIds, users);
  const referrals = await seedFundraisers(prisma, anchor, users, programs);
  const donations = await seedDonations(
    prisma,
    anchor,
    users,
    programs,
    referrals,
  );
  await seedPrayers(prisma, anchor, donations, users.adminId);

  const zakatConfig = await seedZakatConfig(prisma, anchor, users.adminId, env);
  await seedZakatTransactions(prisma, anchor, users, zakatConfig);

  await seedArticles(prisma, anchor);
  await seedProgramUpdates(prisma, anchor, programs);

  const withdrawals = await seedWithdrawals(prisma, anchor, users, programs);
  await seedDistributionsAndReports(
    prisma,
    anchor,
    users,
    programs,
    withdrawals,
  );

  await seedAIKnowledge(prisma, users.adminId);
  await seedSiteSettings(prisma, users.adminId, env);

  if (!isProductionEnv(env)) {
    const report = await verifyFinancialInvariants(prisma);
    if (!report.passed) {
      const details = report.checks
        .filter((c) => !c.passed)
        .map((c) => `Invarian ${c.id}: ${c.violations.join("; ")}`)
        .join("\n");
      throw new Error(`Verifikasi invarian keuangan pasca-seed gagal:\n${details}`);
    }
  }
}
