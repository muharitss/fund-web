import { spawnSync } from "node:child_process";

const LOCAL_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "postgres",
  "db",
]);

export function assertSafeDbReset(
  env: Record<string, string | undefined> = process.env,
): void {
  if (env.NODE_ENV === "production" || env.APP_ENV === "production") {
    throw new Error(
      "DITOLAK: db:reset dilarang dijalankan pada environment production.",
    );
  }

  const rawUrl = env.DATABASE_URL?.trim();
  if (!rawUrl) {
    throw new Error("DITOLAK: DATABASE_URL tidak ditemukan.");
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("DITOLAK: DATABASE_URL tidak valid.");
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `DITOLAK: db:reset hanya diizinkan untuk database lokal (${Array.from(LOCAL_HOSTS).join(", ")}), bukan host "${host}".`,
    );
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/safe-db-reset.ts");

if (isDirectExecution) {
  assertSafeDbReset(process.env);
  const result = spawnSync("npx", ["prisma", "migrate", "reset"], {
    stdio: "inherit",
    shell: false,
  });
  process.exit(result.status ?? 1);
}
