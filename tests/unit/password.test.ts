import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("hashes password with bcrypt cost 12 and verifies matching password", async () => {
    const hash = await hashPassword("Rahasia123");
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    await expect(verifyPassword("Rahasia123", hash)).resolves.toBe(true);
    await expect(verifyPassword("Salah123", hash)).resolves.toBe(false);
  });
});
