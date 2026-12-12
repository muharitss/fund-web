import { describe, expect, it } from "vitest";
import {
  maskAccountNumber,
  redactAuditPayload,
} from "@/features/audit/services/redact";

describe("Audit log redaction & masking", () => {
  it("redacts sensitive credentials and masks bank account numbers recursively", () => {
    const payload = {
      password: "super-secret-password",
      passwordHash: "$2b$12$abcdef",
      serverKey: "Mid-server-secret",
      snapToken: "snap-xyz",
      nested: {
        token: "jwt-123",
        accountNumber: "7123456789",
        bankName: "BSI",
      },
      items: [{ apiSecret: "sec-1", label: "ok" }],
    };

    const redacted = redactAuditPayload(payload) as Record<string, unknown>;
    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.passwordHash).toBe("[REDACTED]");
    expect(redacted.serverKey).toBe("[REDACTED]");
    expect(redacted.snapToken).toBe("[REDACTED]");

    const nested = redacted.nested as Record<string, unknown>;
    expect(nested.token).toBe("[REDACTED]");
    expect(nested.accountNumber).toBe("•••• 6789");
    expect(nested.bankName).toBe("BSI");

    const items = redacted.items as Array<Record<string, unknown>>;
    expect(items[0]?.apiSecret).toBe("[REDACTED]");
    expect(items[0]?.label).toBe("ok");
  });

  it("masks short account numbers safely", () => {
    expect(maskAccountNumber("123")).toBe("••••");
    expect(maskAccountNumber("9876543210")).toBe("•••• 3210");
  });
});
