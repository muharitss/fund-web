import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";

describe("password reset validation", () => {
  it("normalizes and validates forgot-password email", () => {
    const valid = forgotPasswordSchema.safeParse({
      email: "  Donatur@Contoh.ID ",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("donatur@contoh.id");
    }

    const invalid = forgotPasswordSchema.safeParse({ email: "bukan-email" });
    expect(invalid.success).toBe(false);
  });

  it("enforces strong password, matching confirmation, and valid token length", () => {
    const token = "a".repeat(64);
    const valid = resetPasswordSchema.safeParse({
      token,
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(valid.success).toBe(true);

    const mismatch = resetPasswordSchema.safeParse({
      token,
      password: "Password123",
      confirmPassword: "Password456",
    });
    expect(mismatch.success).toBe(false);

    const shortToken = resetPasswordSchema.safeParse({
      token: "short",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(shortToken.success).toBe(false);
  });
});
