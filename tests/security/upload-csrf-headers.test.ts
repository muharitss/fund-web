import { describe, expect, it, vi } from "vitest";
import { POST as uploadCoverPost } from "@/app/api/admin/articles/upload-cover/route";
import { POST as uploadLogoPost } from "@/app/api/admin/settings/upload-logo/route";
import { POST as withdrawalProofPost } from "@/app/api/admin/withdrawals/[id]/proof/route";
import { POST as donationsPost } from "@/app/api/donations/route";
import { DELETE as organizerDocDelete } from "@/app/api/organizer/documents/[id]/route";
import { POST as zakatPost } from "@/app/api/zakat/route";
import { handleAiChatRequest } from "@/features/ai-assistant/services/handle-chat-request";
import {
  validateAvatarFile,
  validateDocumentFile,
} from "@/lib/cloudinary/upload";
import { buildSecurityHeaders } from "@/lib/security/headers";
import { isAllowedRequestOrigin } from "@/lib/security/origin";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

describe("keamanan upload, CSRF origin, header keamanan, dan error handling", () => {
  it("menolak berkas upload dengan MIME palsu, ukuran berlebih, atau ekstensi ganda berbahaya", () => {
    const fakePngBytes = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const spoofedImg = validateAvatarFile({
      type: "image/png",
      size: fakePngBytes.length,
      bytes: fakePngBytes,
    });
    expect(spoofedImg.ok).toBe(false);

    const fakePdfBytes = new TextEncoder().encode("NOT-A-PDF-HEADER");
    const spoofedPdf = validateDocumentFile({
      type: "application/pdf",
      size: fakePdfBytes.length,
      bytes: fakePdfBytes,
    });
    expect(spoofedPdf.ok).toBe(false);

    const oversized = validateDocumentFile({
      type: "application/pdf",
      size: 6 * 1024 * 1024,
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
    });
    expect(oversized.ok).toBe(false);

    const executableMime = validateDocumentFile({
      type: "application/x-msdownload",
      size: 100,
      bytes: new Uint8Array(100),
    });
    expect(executableMime.ok).toBe(false);
  });

  it("memblokir permintaan mutasi lintas origin (CSRF) dan mengizinkan same-origin", async () => {
    const sameOriginReq = new Request("http://localhost:3000/api/donations", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
      },
    });
    expect(isAllowedRequestOrigin(sameOriginReq)).toBe(true);

    const crossOriginReq = new Request("http://localhost:3000/api/donations", {
      method: "POST",
      headers: {
        origin: "https://attacker.example",
        host: "localhost:3000",
      },
    });
    expect(isAllowedRequestOrigin(crossOriginReq)).toBe(false);

    const donRes = await donationsPost(crossOriginReq);
    expect(donRes.status).toBe(403);

    const zakatRes = await zakatPost(
      new Request("http://localhost:3000/api/zakat", {
        method: "POST",
        headers: {
          origin: "https://attacker.example",
          host: "localhost:3000",
        },
        body: "{}",
      }),
    );
    expect(zakatRes.status).toBe(403);

    const aiRes = await handleAiChatRequest(
      new Request("http://localhost:3000/api/ai/chat", {
        method: "POST",
        headers: {
          origin: "https://attacker.example",
          host: "localhost:3000",
        },
        body: JSON.stringify({ message: "Halo" }),
      }),
    );
    expect(aiRes.status).toBe(403);

    const crossOriginHeaders = {
      origin: "https://attacker.example",
      host: "localhost:3000",
    };

    expect(
      (
        await uploadLogoPost(
          new Request("http://localhost:3000/api/admin/settings/upload-logo", {
            method: "POST",
            headers: crossOriginHeaders,
          }),
        )
      ).status,
    ).toBe(403);

    expect(
      (
        await uploadCoverPost(
          new Request("http://localhost:3000/api/admin/articles/upload-cover", {
            method: "POST",
            headers: crossOriginHeaders,
          }),
        )
      ).status,
    ).toBe(403);

    expect(
      (
        await withdrawalProofPost(
          new Request("http://localhost:3000/api/admin/withdrawals/wd_1/proof", {
            method: "POST",
            headers: crossOriginHeaders,
          }),
          { params: Promise.resolve({ id: "wd_1" }) },
        )
      ).status,
    ).toBe(403);

    expect(
      (
        await organizerDocDelete(
          new Request("http://localhost:3000/api/organizer/documents/doc_1", {
            method: "DELETE",
            headers: crossOriginHeaders,
          }),
          { params: Promise.resolve({ id: "doc_1" }) },
        )
      ).status,
    ).toBe(403);
  });

  it("menetapkan header keamanan termasuk CSP untuk Midtrans/Cloudinary dan HSTS hanya di production", () => {
    const devHeaders = buildSecurityHeaders(false);
    const prodHeaders = buildSecurityHeaders(true);

    const devMap = new Map(devHeaders.map((h) => [h.key, h.value]));
    const prodMap = new Map(prodHeaders.map((h) => [h.key, h.value]));

    expect(devMap.get("X-Content-Type-Options")).toBe("nosniff");
    expect(devMap.get("X-Frame-Options")).toBe("DENY");
    expect(devMap.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(devMap.has("Strict-Transport-Security")).toBe(false);

    const csp = prodMap.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("https://app.sandbox.midtrans.com");
    expect(csp).toContain("https://app.midtrans.com");
    expect(csp).toContain("https://res.cloudinary.com");
    expect(csp).toContain(
      "img-src 'self' data: blob: https://res.cloudinary.com https://api.cloudinary.com",
    );
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(prodMap.get("Strict-Transport-Security")).toContain("max-age=31536000");
  });

  it("respons error API tidak membocorkan stack trace atau path internal server", async () => {
    const res = await donationsPost(
      new Request("http://localhost:3000/api/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad-json",
      }),
    );
    expect(res.status).toBe(400);
    const bodyText = await res.text();
    expect(bodyText).not.toMatch(/\bat\s+[A-Za-z0-9_.]+\s+\(|node_modules|\/home\/|PrismaClient/i);
  });
});
