import {
  AuditActorType,
  Role,
  VerificationDocumentType,
  VerificationStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  getOrganizerDocumentSignedUrl,
  type OrganizerProfileRepository,
} from "@/features/organizers/services/organizer-profile";
import { generateSignedPrivateDocumentUrl } from "@/lib/cloudinary/upload";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("private verification document access", () => {
  const accessLogs: Array<{ actorId: string; actorType: AuditActorType; documentId: string }> = [];

  const repo: OrganizerProfileRepository = {
    findByUserId: async () => null,
    upsertProfile: async () => {
      throw new Error("unused");
    },
    addDocument: async () => {
      throw new Error("unused");
    },
    findDocumentWithOwner: async (documentId) => {
      if (documentId !== "doc_secret") return null;
      return {
        id: "doc_secret",
        organizerId: "org_1",
        docType: VerificationDocumentType.ID_CARD,
        storageKey: "fund-zakat/organizer-docs/org_1/ktp",
        resourceType: "image",
        mimeType: "image/jpeg",
        sizeBytes: 120_000,
        createdAt: new Date("2026-12-12T00:00:00Z"),
        organizerUserId: "owner_1",
        verificationStatus: VerificationStatus.SUBMITTED,
      };
    },
    deleteDocument: async () => {},
    logDocumentAccess: async (input) => {
      accessLogs.push({
        actorId: input.actorId,
        actorType: input.actorType,
        documentId: input.documentId,
      });
    },
  };

  it("blocks access from other users (IDOR) and grants short-lived signed URLs to owner & admin with audit logs", async () => {
    accessLogs.length = 0;
    const cloudinaryConfig = {
      cloudName: "demo-cloud",
      apiKey: "123456",
      apiSecret: "super-secret",
    };

    const otherUserRes = await getOrganizerDocumentSignedUrl(
      { id: "attacker_2", role: Role.USER },
      "doc_secret",
      { ip: "10.0.0.2" },
      { repo, isStorageConfigured: () => true },
    );
    expect(otherUserRes.ok).toBe(false);
    if (!otherUserRes.ok) expect(otherUserRes.statusCode).toBe(403);
    expect(accessLogs).toHaveLength(0);

    const ownerRes = await getOrganizerDocumentSignedUrl(
      { id: "owner_1", role: Role.USER },
      "doc_secret",
      { ip: "10.0.0.1" },
      {
        repo,
        isStorageConfigured: () => true,
        signDocumentUrl: (input) =>
          generateSignedPrivateDocumentUrl(input, {
            config: cloudinaryConfig,
            nowSeconds: () => 1700000000,
          }),
      },
    );
    expect(ownerRes.ok).toBe(true);
    if (ownerRes.ok) {
      expect(ownerRes.url).toContain("type=authenticated");
      expect(ownerRes.url).toContain("signature=");
      expect(ownerRes.url).toContain("expires_at=1700000120");
    }

    const adminRes = await getOrganizerDocumentSignedUrl(
      { id: "admin_1", role: Role.ADMIN },
      "doc_secret",
      { ip: "10.0.0.9" },
      {
        repo,
        isStorageConfigured: () => true,
        signDocumentUrl: (input) =>
          generateSignedPrivateDocumentUrl(input, {
            config: cloudinaryConfig,
            nowSeconds: () => 1700000000,
          }),
      },
    );
    expect(adminRes.ok).toBe(true);
    expect(accessLogs).toEqual([
      { actorId: "owner_1", actorType: AuditActorType.USER, documentId: "doc_secret" },
      { actorId: "admin_1", actorType: AuditActorType.ADMIN, documentId: "doc_secret" },
    ]);
  });
});
