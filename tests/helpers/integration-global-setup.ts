import { execFileSync } from "node:child_process";
import { assertTestDatabaseUrl } from "./db";

export default function setup() {
  const testDbUrl = assertTestDatabaseUrl(process.env.DATABASE_URL_TEST);
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: testDbUrl,
    },
  });
}
