import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/config/env";

const validProdEnv: Record<string, string> = {
  NODE_ENV: "production",
  APP_ENV: "production",
  DATABASE_URL: "postgresql://user:pass@db.example.com:5432/fund_zakat?sslmode=require",
  AUTH_SECRET: "a-very-strong-production-secret-at-least-32-chars",
  AUTH_TRUST_HOST: "true",
  APP_URL: "https://fundzakat.example.org",
  NEXT_PUBLIC_APP_URL: "https://fundzakat.example.org",
  MIDTRANS_SERVER_KEY: "Mid-server-example-live-key",
  MIDTRANS_IS_PRODUCTION: "true",
  NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: "Mid-client-example-live-key",
  CLOUDINARY_CLOUD_NAME: "lembaga-prod",
  CLOUDINARY_API_KEY: "1234567890",
  CLOUDINARY_API_SECRET: "cloudinary-secret-example",
  CRON_SECRET: "cron-secret-example-value",
};

describe("production env validation", () => {
  it("accepts a complete strict production configuration", () => {
    const parsed = parseServerEnv(validProdEnv);
    expect(parsed.APP_ENV).toBe("production");
    expect(parsed.MIDTRANS_IS_PRODUCTION).toBe(true);
    expect(parsed.ALLOW_PROD_SEED).toBe(false);
    expect(parsed.WITHDRAWAL_ENFORCE_DUAL_CONTROL).toBe(true);
  });

  it("rejects startup when Midtrans keys are missing (mock mode forbidden in production)", () => {
    const envWithoutMidtrans = { ...validProdEnv };
    delete envWithoutMidtrans.MIDTRANS_SERVER_KEY;
    expect(() => parseServerEnv(envWithoutMidtrans)).toThrow(/mode mock dilarang/i);
  });

  it("rejects startup when ALLOW_PROD_SEED is true in production", () => {
    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        ALLOW_PROD_SEED: "true",
      }),
    ).toThrow(/ALLOW_PROD_SEED/);
  });

  it("rejects strict production when MIDTRANS_IS_PRODUCTION is false, Cloudinary missing, CRON_SECRET missing, non-HTTPS URL, or short AUTH_SECRET", () => {
    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        MIDTRANS_IS_PRODUCTION: "false",
      }),
    ).toThrow(/MIDTRANS_IS_PRODUCTION/);

    const withoutCloudinary = { ...validProdEnv };
    delete withoutCloudinary.CLOUDINARY_API_SECRET;
    expect(() => parseServerEnv(withoutCloudinary)).toThrow(/CLOUDINARY/);

    const withoutCron = { ...validProdEnv };
    delete withoutCron.CRON_SECRET;
    expect(() => parseServerEnv(withoutCron)).toThrow(/CRON_SECRET/);

    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        APP_URL: "http://fundzakat.example.org",
      }),
    ).toThrow(/https:\/\//);

    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        AUTH_SECRET: "too-short-secret",
      }),
    ).toThrow(/AUTH_SECRET minimal 32/);

    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        AUTH_URL: "http://fundzakat.example.org",
      }),
    ).toThrow(/AUTH_URL wajib menggunakan https:\/\//);

    expect(() =>
      parseServerEnv({
        ...validProdEnv,
        AUTH_TRUST_HOST: "false",
      }),
    ).toThrow(/AUTH_URL atau AUTH_TRUST_HOST=true/);
  });

  it("allows staging environment with Midtrans Sandbox when HTTPS, strong AUTH_SECRET, and non-mock keys are present", () => {
    const parsed = parseServerEnv({
      ...validProdEnv,
      APP_ENV: "staging",
      MIDTRANS_SERVER_KEY: "SB-Mid-server-example-sandbox",
      NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: "SB-Mid-client-example-sandbox",
      MIDTRANS_IS_PRODUCTION: "false",
      CRON_SECRET: "",
    });
    expect(parsed.APP_ENV).toBe("staging");
    expect(parsed.MIDTRANS_IS_PRODUCTION).toBe(false);
  });
});
