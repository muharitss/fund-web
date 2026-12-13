import { assertTestDatabaseUrl } from "./db";

const testDbUrl = assertTestDatabaseUrl(process.env.DATABASE_URL_TEST);
process.env.DATABASE_URL = testDbUrl;
process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-integration-test";
