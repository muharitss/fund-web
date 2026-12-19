import {
  OrganizerType,
  VerificationDocumentType,
  VerificationStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  uploadOrganizerDocument,
  upsertOrganizerProfile,
  type OrganizerProfileRecord,
  type OrganizerProfileRepository,
  type VerificationDocumentRecord,
} from "@/features/organizers/services/organizer-profile";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

function makePdfBytes(): Uint8Array {
  return new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
}

function makeRepo(initialStatus: VerificationStatus = VerificationStatus.DRAFT) {
  let profile: OrganizerProfileRecord | null = null;
  const docs: VerificationDocumentRecord[] = [];
  const auditActions: string[] = [];

  const repo: OrganizerProfileRepository = {
    async findByUserId(userId) {
      if (!profile || profile.userId !== userId) return null;
      return { ...profile, documents: [...docs] };
    },
    async upsertProfile(userId, data, meta) {
      const now = new Date();
      profile = {
        id: profile?.id ?? "org_1",
        userId,
        type: data.type,
        name: data.name,
        description: data.description,
        phone: data.phone,
        address: data.address,
        websiteUrl: data.websiteUrl,
        logoUrl: null,
        logoPublicId: null,
        verificationStatus: profile?.verificationStatus ?? initialStatus,
        rejectionReason: null,
        verifiedAt: null,
        verifiedById: null,
        createdAt: profile?.createdAt ?? now,
        updatedAt: now,
        documents: [...docs],
      };
      auditActions.push(meta.isCreate ? "CREATED" : "UPDATED");
      return profile;
    },
    async addDocument(organizerId, _userId, doc) {
      const record: VerificationDocumentRecord = {
        id: `doc_${docs.length + 1}`,
        organizerId,
        docType: doc.docType,
        storageKey: doc.storageKey,
        resourceType: doc.resourceType,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        createdAt: new Date(),
      };
      docs.push(record);
      auditActions.push("DOC_UPLOADED");
      return record;
    },
    async findDocumentWithOwner() {
      return null;
    },
    async deleteDocument() {},
    async logDocumentAccess() {},
  };

  return {
    repo,
    getProfile: () => profile,
    setStatus: (status: VerificationStatus) => {
      if (profile) profile.verificationStatus = status;
    },
    docs,
    auditActions,
  };
}

describe("organizer profile & private document upload", () => {
  const validInput = {
    type: OrganizerType.INSTITUTION,
    name: "Yayasan Cahaya Kebaikan",
    description: "Lembaga sosial yang fokus pada pendidikan dan air bersih desa.",
    phone: "081234567890",
    address: "Jl. Melati No. 10, Jakarta Selatan",
    websiteUrl: "https://cahaya.or.id",
  };

  it("creates profile in DRAFT and blocks updates once SUBMITTED", async () => {
    const state = makeRepo();
    const created = await upsertOrganizerProfile("user_1", validInput, {}, { repo: state.repo });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.profile.verificationStatus).toBe(VerificationStatus.DRAFT);
    }

    state.setStatus(VerificationStatus.SUBMITTED);
    const locked = await upsertOrganizerProfile(
      "user_1",
      { ...validInput, name: "Nama Diubah" },
      {},
      { repo: state.repo },
    );
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.statusCode).toBe(409);
  });

  it("rejects document upload when Cloudinary is unconfigured or file invalid", async () => {
    const state = makeRepo();
    await upsertOrganizerProfile("user_1", validInput, {}, { repo: state.repo });

    const unconfigured = await uploadOrganizerDocument(
      "user_1",
      VerificationDocumentType.ID_CARD,
      { type: "application/pdf", size: 8, bytes: makePdfBytes() },
      {},
      { repo: state.repo, isStorageConfigured: () => false },
    );
    expect(unconfigured.ok).toBe(false);
    if (!unconfigured.ok) expect(unconfigured.statusCode).toBe(503);

    const fakePdf = await uploadOrganizerDocument(
      "user_1",
      VerificationDocumentType.ID_CARD,
      { type: "application/pdf", size: 8, bytes: new Uint8Array([1, 2, 3, 4, 5]) },
      {},
      { repo: state.repo, isStorageConfigured: () => true },
    );
    expect(fakePdf.ok).toBe(false);
    if (!fakePdf.ok) expect(fakePdf.statusCode).toBe(400);

    const okUpload = await uploadOrganizerDocument(
      "user_1",
      VerificationDocumentType.ID_CARD,
      { type: "application/pdf", size: 8, bytes: makePdfBytes() },
      {},
      {
        repo: state.repo,
        isStorageConfigured: () => true,
        uploadDocument: async () => ({
          publicId: "fund-zakat/organizer-docs/org_1/doc1",
          resourceType: "raw",
        }),
      },
    );
    expect(okUpload.ok).toBe(true);
    expect(state.docs).toHaveLength(1);
  });

  it("blocks creating own organizer profile while active in another institution team", async () => {
    const state = makeRepo();
    const res = await upsertOrganizerProfile(
      "operator_1",
      validInput,
      {},
      {
        repo: {
          ...state.repo,
          hasActiveTeamMembership: async () => true,
        },
      },
    );
    expect(res).toMatchObject({ ok: false, statusCode: 409 });
  });
});
