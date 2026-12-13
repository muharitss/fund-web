import { describe, expect, it } from "vitest";
import { createLogger, formatStructuredLog, redactLogMeta } from "@/lib/logger";

describe("structured logger & redaction", () => {
  it("redacts secrets, tokens, PII, AI messages, and masks bank account numbers", () => {
    const redacted = redactLogMeta({
      password: "MySecretPassword123",
      serverKey: "SB-Mid-server-secret",
      snapToken: "snap-tok-999",
      authorization: "Bearer abc.def",
      donorEmail: "donatur@example.com",
      donorPhone: "081234567890",
      aiMessage: "Bagaimana hukum zakat penghasilan?",
      bankAccountNumber: "123456789012",
      safeField: "DON-20261214-001",
      nested: {
        apiSecret: "cloudinary-secret",
        email: "nested@example.com",
      },
    }) as Record<string, unknown>;

    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.serverKey).toBe("[REDACTED]");
    expect(redacted.snapToken).toBe("[REDACTED]");
    expect(redacted.authorization).toBe("[REDACTED]");
    expect(redacted.donorEmail).toBe("[REDACTED]");
    expect(redacted.donorPhone).toBe("[REDACTED]");
    expect(redacted.aiMessage).toBe("[REDACTED]");
    expect(redacted.bankAccountNumber).toBe("•••• 9012");
    expect(redacted.safeField).toBe("DON-20261214-001");
    expect(redacted.nested).toEqual({
      apiSecret: "[REDACTED]",
      email: "[REDACTED]",
    });
  });

  it("formats structured JSON logs with module, orderId, durationMs, and sanitized meta", () => {
    const lines: string[] = [];
    const log = createLogger("payments/webhook", {
      info: (line) => lines.push(line),
    });

    log.info("Webhook diproses", {
      requestId: "req-123",
      orderId: "DON-20261214-XYZ",
      durationMs: 37.8,
      meta: { token: "secret-token", outcome: "APPLIED" },
    });

    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(parsed.level).toBe("info");
    expect(parsed.module).toBe("payments/webhook");
    expect(parsed.requestId).toBe("req-123");
    expect(parsed.orderId).toBe("DON-20261214-XYZ");
    expect(parsed.durationMs).toBe(38);
    expect(parsed.meta).toEqual({
      token: "[REDACTED]",
      outcome: "APPLIED",
    });

    const formatted = formatStructuredLog("error", "auth", "Login gagal", {
      meta: { error: new Error("Invalid credentials") },
    });
    expect(formatted.meta).toEqual({
      error: { name: "Error", message: "Invalid credentials" },
    });
  });
});
