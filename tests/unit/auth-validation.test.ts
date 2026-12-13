import { describe, expect, it } from "vitest";
import {
  loginSchema,
  registerSchema,
  sanitizeCallbackUrl,
} from "@/lib/validations/auth";

describe("validasi autentikasi & callbackUrl", () => {
  it("memvalidasi pendaftaran dan login serta menormalkan email", () => {
    const regOk = registerSchema.safeParse({
      name: "Ahmad Demo",
      email: "  AHMAD@Demo.Test ",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(regOk.success).toBe(true);
    if (regOk.success) {
      expect(regOk.data.email).toBe("ahmad@demo.test");
    }

    expect(
      registerSchema.safeParse({
        name: "Ahmad",
        email: "ahmad@demo.test",
        password: "Password123",
        confirmPassword: "Beda123",
      }).success,
    ).toBe(false);

    expect(
      loginSchema.safeParse({ email: "invalid", password: "123" }).success,
    ).toBe(false);
  });

  it("menolak open redirect pada callbackUrl dan hanya mengizinkan path relatif aman", () => {
    expect(sanitizeCallbackUrl("/akun/riwayat?tab=zakat")).toBe(
      "/akun/riwayat?tab=zakat",
    );
    expect(sanitizeCallbackUrl("https://evil.example/phish")).toBe("/akun");
    expect(sanitizeCallbackUrl("//evil.example")).toBe("/akun");
    expect(sanitizeCallbackUrl("/\\evil.example")).toBe("/akun");
    expect(sanitizeCallbackUrl("/akun\r\nLocation: https://evil.example")).toBe(
      "/akun",
    );
    expect(sanitizeCallbackUrl("javascript:alert(1)")).toBe("/akun");
  });
});
