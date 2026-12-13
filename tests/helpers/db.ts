import { PrismaClient } from "@prisma/client";

/**
 * Pastikan URL database test benar-benar menunjuk ke database terisolasi khusus test.
 * Menolak URL production/development agar data non-test tidak pernah ter-truncate.
 */
export function assertTestDatabaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    throw new Error(
      "DATABASE_URL_TEST wajib diisi untuk menjalankan integration test database nyata.",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("DATABASE_URL_TEST bukan URL koneksi PostgreSQL yang valid.");
  }

  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error("DATABASE_URL_TEST harus menggunakan protokol postgresql://.");
  }

  const dbName = parsed.pathname.replace(/^\/+/, "").toLowerCase();
  if (!dbName || /prod|production|staging/.test(dbName) || !dbName.includes("test")) {
    throw new Error(
      `Menolak menjalankan integration test pada database non-test ("${dbName || "kosong"}"). Nama database wajib mengandung "test".`,
    );
  }

  return trimmed;
}

export function createTestPrismaClient(): PrismaClient {
  const url = assertTestDatabaseUrl(process.env.DATABASE_URL_TEST);
  return new PrismaClient({
    datasources: { db: { url } },
  });
}

const TABLES_TO_TRUNCATE = [
  "distribution_report_items",
  "distribution_reports",
  "distributions",
  "withdrawals",
  "fundraiser_attributions",
  "fundraiser_referrals",
  "fundraiser_profiles",
  "fundraiser_applications",
  "donation_prayers",
  "payment_webhook_events",
  "payment_transactions",
  "donations",
  "zakat_transactions",
  "zakat_calculation_configs",
  "financial_ledgers",
  "audit_logs",
  "notifications",
  "program_updates",
  "programs",
  "program_categories",
  "articles",
  "article_categories",
  "verification_documents",
  "organizer_profiles",
  "ai_knowledge_base",
  "ai_faqs",
  "site_settings",
  "user_profiles",
  "accounts",
  "sessions",
  "verification_tokens",
  "users",
];

export async function truncateAllTables(prisma: PrismaClient): Promise<void> {
  assertTestDatabaseUrl(process.env.DATABASE_URL_TEST);
  const quoted = TABLES_TO_TRUNCATE.map((t) => `"${t}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE;`);
}
