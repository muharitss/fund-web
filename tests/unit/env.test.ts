import { describe, expect, it } from "vitest";
import {
  isAiConfigured,
  isCloudinaryConfigured,
  isMidtransConfigured,
  parseServerEnv,
} from "@/config/env";
import { parseClientEnv } from "@/config/env.client";

const validBaseEnv = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/fund_zakat",
  AUTH_SECRET: "super-secret-value-for-tests",
  APP_URL: "http://localhost:3000",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
};

describe("env validation", () => {
  it("parses required server variables with sensible optional defaults", () => {
    const parsed = parseServerEnv(validBaseEnv);
    expect(parsed.MIDTRANS_IS_PRODUCTION).toBe(false);
    expect(parsed.AI_PROVIDER).toBe("none");
    expect(parsed.RATE_LIMIT_LOGIN_MAX).toBe(5);
    expect(parsed.RATE_LIMIT_LOGIN_WINDOW_MS).toBe(900_000);
    expect(parsed.RATE_LIMIT_REGISTER_MAX).toBe(3);
    expect(parsed.RATE_LIMIT_REGISTER_WINDOW_MS).toBe(3_600_000);
  });

  it("throws a clear error when required server variables are missing", () => {
    expect(() => parseServerEnv({ DATABASE_URL: "" })).toThrow(
      /DATABASE_URL|AUTH_SECRET|APP_URL/,
    );
  });

  it("validates client env independently without secrets", () => {
    const parsed = parseClientEnv({
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: "",
    });
    expect(parsed.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(parsed.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY).toBeUndefined();
    expect(() => parseClientEnv({})).toThrow(/NEXT_PUBLIC_APP_URL/);
  });

  it("detects optional service configuration accurately", () => {
    expect(isMidtransConfigured(validBaseEnv)).toBe(false);
    expect(
      isMidtransConfigured({
        ...validBaseEnv,
        MIDTRANS_SERVER_KEY: "SB-Mid-server-xxx",
        NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: "SB-Mid-client-xxx",
      }),
    ).toBe(true);

    expect(isCloudinaryConfigured(validBaseEnv)).toBe(false);
    expect(
      isCloudinaryConfigured({
        ...validBaseEnv,
        CLOUDINARY_CLOUD_NAME: "demo",
        CLOUDINARY_API_KEY: "123",
        CLOUDINARY_API_SECRET: "abc",
      }),
    ).toBe(true);

    expect(isAiConfigured({ AI_PROVIDER: "none", AI_API_KEY: "key" })).toBe(
      false,
    );
    expect(isAiConfigured({ AI_PROVIDER: "gemini", AI_API_KEY: "" })).toBe(
      false,
    );
    expect(isAiConfigured({ AI_PROVIDER: "gemini", AI_API_KEY: "key" })).toBe(
      true,
    );
  });
});
