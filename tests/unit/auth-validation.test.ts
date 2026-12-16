import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  MAX_EMAIL_LENGTH,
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

  it("menolak password melebihi 72 karakter atau 72 byte UTF-8", () => {
    const tooLongAscii = `${"a".repeat(72)}1`;
    expect(
      registerSchema.safeParse({
        name: "Ahmad Demo",
        email: "ahmad@demo.test",
        password: tooLongAscii,
        confirmPassword: tooLongAscii,
      }).success,
    ).toBe(false);

    expect(
      loginSchema.safeParse({
        email: "ahmad@demo.test",
        password: tooLongAscii,
      }).success,
    ).toBe(false);

    // 36 karakter emoji/non-ASCII (> 72 byte meski < 72 karakter UTF-16)
    const multiByte72 = `${"é".repeat(36)}a1`;
    expect(
      registerSchema.safeParse({
        name: "Ahmad Demo",
        email: "ahmad@demo.test",
        password: multiByte72,
        confirmPassword: multiByte72,
      }).success,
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

  it("menolak email yang melebihi panjang maksimum 254 karakter", () => {
    const overlongEmail = `${"a".repeat(246)}@test.com`;
    expect(overlongEmail.length).toBeGreaterThan(MAX_EMAIL_LENGTH);

    expect(
      registerSchema.safeParse({
        name: "Ahmad Demo",
        email: overlongEmail,
        password: "Password123",
        confirmPassword: "Password123",
      }).success,
    ).toBe(false);

    expect(
      loginSchema.safeParse({
        email: overlongEmail,
        password: "Password123",
      }).success,
    ).toBe(false);

    expect(
      forgotPasswordSchema.safeParse({
        email: overlongEmail,
      }).success,
    ).toBe(false);
  });
});
