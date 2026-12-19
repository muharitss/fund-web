import {
  OrganizerType,
  Role,
  VerificationDocumentType,
  VerificationStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  approveOrganizer,
  rejectOrganizer,
  type ReviewOrganizerRepository,
} from "@/features/organizers/services/review-organizer";
import {
  submitOrganizerVerification,
  type SubmitVerificationRepository,
} from "@/features/organizers/services/submit-verification";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("organizer verification workflow", () => {
  it("requires complete profile + ID_CARD on submit, atomically approves, and enforces admin-only + rejection reason", async () => {
    let status: VerificationStatus = VerificationStatus.DRAFT;
    let userRole: Role = Role.USER;
    let hasIdCard = false;
    const notifications: string[] = [];
    const audits: string[] = [];

    const submitRepo: SubmitVerificationRepository = {
      findByUserId: async () => ({
        id: "org_1",
        userId: "user_1",
        type: OrganizerType.INDIVIDUAL,
        name: "Budi Santoso",
        description: "Aktif menyalurkan bantuan pendidikan anak yatim.",
        phone: "081234567890",
        address: "Jl. Kenanga No. 5, Bandung",
        websiteUrl: null,
        logoUrl: null,
        logoPublicId: null,
        verificationStatus: status,
        rejectionReason: null,
        verifiedAt: null,
        verifiedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        documents: hasIdCard
          ? [
              {
                id: "doc_1",
                organizerId: "org_1",
                docType: VerificationDocumentType.ID_CARD,
                storageKey: "key",
                resourceType: "image",
                mimeType: "image/jpeg",
                sizeBytes: 1000,
                createdAt: new Date(),
              },
            ]
          : [],
      }),
      markSubmitted: async () => {
        status = VerificationStatus.SUBMITTED;
        audits.push("SUBMITTED");
      },
    };

    const missingId = await submitOrganizerVerification(
      "user_1",
      {},
      { repo: submitRepo, isStorageConfigured: () => true },
    );
    expect(missingId.ok).toBe(false);

    hasIdCard = true;
    const submitted = await submitOrganizerVerification(
      "user_1",
      {},
      { repo: submitRepo, isStorageConfigured: () => true },
    );
    expect(submitted.ok).toBe(true);
    expect(status).toBe(VerificationStatus.SUBMITTED);

    const reviewRepo: ReviewOrganizerRepository = {
      findById: async () => ({
        id: "org_1",
        userId: "user_1",
        name: "Budi Santoso",
        verificationStatus: status,
        userRole,
        activeProgramCount: 1,
      }),
      approveInTx: async (input) => {
        status = VerificationStatus.APPROVED;
        userRole = input.nextUserRole;
        audits.push("APPROVED");
        notifications.push("ORGANIZER_APPROVED");
      },
      rejectInTx: async (input) => {
        status = VerificationStatus.REJECTED;
        audits.push(input.revoked ? "REVOKED" : "REJECTED");
        notifications.push("ORGANIZER_REJECTED");
      },
    };

    const nonAdmin = await approveOrganizer(
      { id: "u2", role: Role.USER },
      "org_1",
      {},
      { repo: reviewRepo },
    );
    expect(nonAdmin.ok).toBe(false);
    if (!nonAdmin.ok) expect(nonAdmin.statusCode).toBe(403);

    const approved = await approveOrganizer(
      { id: "admin_1", role: Role.ADMIN },
      "org_1",
      {},
      { repo: reviewRepo },
    );
    expect(approved.ok).toBe(true);
    expect(status).toBe(VerificationStatus.APPROVED);
    expect(userRole).toBe(Role.ORGANIZER);
    expect(notifications).toContain("ORGANIZER_APPROVED");

    const shortReason = await rejectOrganizer(
      { id: "admin_1", role: Role.ADMIN },
      "org_1",
      "pendek",
      {},
      { repo: reviewRepo },
    );
    expect(shortReason.ok).toBe(false);

    const revoked = await rejectOrganizer(
      { id: "admin_1", role: Role.ADMIN },
      "org_1",
      "Dokumen lembaga perlu diperbarui ulang.",
      {},
      { repo: reviewRepo },
    );
    expect(revoked.ok).toBe(true);
    if (revoked.ok) {
      expect(revoked.warning).toContain("1 program aktif");
    }
    expect(status).toBe(VerificationStatus.REJECTED);
    expect(audits).toEqual(["SUBMITTED", "APPROVED", "REVOKED"]);
  });

  it("blocks submitting verification while active in another institution team", async () => {
    const markSubmitted = vi.fn();
    const repo: SubmitVerificationRepository = {
      findByUserId: async () => null,
      hasActiveTeamMembership: async () => true,
      markSubmitted,
    };

    const res = await submitOrganizerVerification(
      "operator_1",
      {},
      { repo, isStorageConfigured: () => true },
    );
    expect(res).toMatchObject({ ok: false, statusCode: 409 });
    expect(markSubmitted).not.toHaveBeenCalled();
  });
});
