import { describe, expect, it } from "vitest";
import {
  MAX_SANITIZED_SNIPPET_LEN,
  redactPiiSnippet,
} from "@/features/ai-assistant/services/log-kb-gap";

describe("AI KB gap PII redaction", () => {
  it("redacts email addresses, phone numbers, and account/ID digits", () => {
    const raw =
      "Saya ahmad.pratama@example.com no hp 0812-3456-7890 atau +62 813 9988 7766 rekening 7123456789012 ingin tanya zakat";
    const redacted = redactPiiSnippet(raw);

    expect(redacted).not.toContain("ahmad.pratama@example.com");
    expect(redacted).not.toContain("0812-3456-7890");
    expect(redacted).not.toContain("813 9988 7766");
    expect(redacted).not.toContain("7123456789012");
    expect(redacted).toContain("[EMAIL]");
    expect(redacted).toContain("[TELEPON]");
    expect(redacted).toContain("[NOMOR]");
  });

  it("caps snippet length to at most 160 characters", () => {
    const longQuery =
      "Bagaimana cara menghitung zakat penghasilan, zakat perdagangan, dan zakat investasi saham syariah secara gabungan dalam satu tahun haul penuh untuk keluarga besar?";
    const redacted = redactPiiSnippet(longQuery);
    expect(redacted.length).toBeLessThanOrEqual(MAX_SANITIZED_SNIPPET_LEN);
    expect(redacted.endsWith("...")).toBe(true);
  });
});
