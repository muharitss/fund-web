import { describe, expect, it } from "vitest";
import { sanitizeHtml } from "@/lib/utils/sanitize";
import { sanitizeCallbackUrl } from "@/lib/validations/auth";
import {
  createDonationSchema,
  sanitizePlainText,
} from "@/lib/validations/donation";
import { updateProfileSchema } from "@/lib/validations/profile";
import { saveProgramSchema } from "@/lib/validations/program";
import { createZakatTransactionSchema } from "@/lib/validations/zakat";

describe("keamanan input: mass assignment, XSS, dan open redirect", () => {
  it("menolak atau mengabaikan field sensitif (role, status, userId, amount, isActive)", () => {
    // Skema strict menolak field tambahan pada donasi, zakat, program
    expect(
      createDonationSchema.safeParse({
        programId: "prog_1",
        amount: 50_000,
        donorName: "Donatur",
        donorEmail: "d@example.com",
        status: "PAID",
        userId: "admin_1",
      }).success,
    ).toBe(false);

    expect(
      createZakatTransactionSchema.safeParse({
        calculation: { zakatType: "FITRAH", personCount: 1, paymentMode: "MONEY" },
        muzakkiName: "Muzakki",
        muzakkiEmail: "m@example.com",
        status: "PAID",
        amount: 1,
      }).success,
    ).toBe(false);

    expect(
      saveProgramSchema.safeParse({
        title: "Program Contoh Uji Keamanan",
        categoryId: "cat_1",
        summary: "Ringkasan minimal dua puluh karakter.",
        description: `<p>${"Deskripsi panjang minimal seratus karakter untuk program. ".repeat(3)}</p>`,
        targetAmount: 10_000_000,
        startDate: "2026-12-01",
        status: "ACTIVE",
        isActive: true,
      }).success,
    ).toBe(false);

    // Skema non-strict profil membuang field role/isActive/email dari output parsed
    const profile = updateProfileSchema.safeParse({
      name: "Ahmad Aman",
      phone: "081234567890",
      address: "Jl. Contoh",
      bio: "Bio singkat",
      role: "ADMIN",
      isActive: false,
      email: "hack@evil.test",
    });
    expect(profile.success).toBe(true);
    if (profile.success) {
      expect("role" in profile.data).toBe(false);
      expect("isActive" in profile.data).toBe(false);
      expect("email" in profile.data).toBe(false);
    }
  });

  it("membersihkan payload XSS pada konten HTML maupun teks biasa", () => {
    const xssPayloads = [
      '<script>alert("xss")</script><p>Aman</p>',
      '<img src="x" onerror="alert(1)" />',
      '<a href="javascript:alert(1)">klik</a>',
      '<a href="java&#x09;script:alert(1)">klik</a>',
      '<svg onload="alert(1)"><circle /></svg>',
      '<iframe src="https://evil.example"></iframe><p>Teks</p>',
    ];

    for (const payload of xssPayloads) {
      const clean = sanitizeHtml(payload);
      expect(clean).not.toMatch(/<script|<svg|<iframe|onerror|onload|javascript:/i);
    }

    expect(sanitizePlainText("Nama\u0000\u0007Aman")).toBe("NamaAman");
  });

  it("menolak seluruh vektor open redirect pada callbackUrl", () => {
    const vectors = [
      "https://evil.example",
      "http://evil.example/login",
      "//evil.example",
      "/\\evil.example",
      "///evil.example",
      "javascript:alert(1)",
      "/akun\nSet-Cookie: a=b",
    ];

    for (const v of vectors) {
      const safe = sanitizeCallbackUrl(v, "/akun");
      expect(safe.startsWith("/")).toBe(true);
      expect(safe.startsWith("//")).toBe(false);
    }
  });
});
