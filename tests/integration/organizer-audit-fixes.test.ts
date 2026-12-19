import {
  FundType,
  LedgerEntryType,
  OrganizerLPJStatus,
  OrganizerMemberRole,
  OrganizerMemberStatus,
  OrganizerType,
  ProgramCategoryType,
  ProgramStatus,
  Role,
  VerificationDocumentType,
  VerificationStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  currentUser: null as {
    id: string;
    role: Role;
    name?: string | null;
    email?: string | null;
  } | null,
}));

const prismaMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  organizerProfile: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  organizerMember: {
    findUnique: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  organizerLPJSubmission: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    aggregate: vi.fn(),
  },
  withdrawal: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    aggregate: vi.fn(),
    groupBy: vi.fn(),
  },
  program: {
    findMany: vi.fn(),
    updateMany: vi.fn(),
  },
  financialLedger: {
    groupBy: vi.fn(),
  },
  distribution: {
    aggregate: vi.fn(),
    create: vi.fn(),
  },
  distributionReport: {
    create: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
  notification: {
    create: vi.fn(),
  },
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/auth/guards", () => {
  class UnauthorizedError extends Error {
    readonly statusCode = 401;
    constructor(message = "Autentikasi diperlukan") {
      super(message);
      this.name = "UnauthorizedError";
    }
  }
  class ForbiddenError extends Error {
    readonly statusCode = 403;
    constructor(message = "Anda tidak memiliki akses ke sumber daya ini") {
      super(message);
      this.name = "ForbiddenError";
    }
  }
  return {
    UnauthorizedError,
    ForbiddenError,
    requireUser: vi.fn(async () => {
      if (!state.currentUser) {
        throw new UnauthorizedError();
      }
      return state.currentUser;
    }),
  };
});

vi.mock("@/lib/cloudinary/upload", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/cloudinary/upload")>();
  return {
    ...actual,
    isCloudinaryConfigured: vi.fn(() => true),
    generateSignedPrivateDocumentUrl: vi.fn(
      ({ publicId }: { publicId: string }) =>
        `https://signed.example.test/${publicId}`,
    ),
  };
});

import { GET as getWithdrawalProof } from "@/app/api/admin/withdrawals/[id]/proof/route";
import { POST as postOrganizerDocument } from "@/app/api/organizer/documents/route";
import {
  approveOrganizerLpj,
  saveOrSubmitOrganizerLpj,
  type OrganizerLpjRepository,
} from "@/features/distributions/services/organizer-lpj";
import {
  inviteOrganizerMember,
  resolveOrganizerAccessForUser,
  respondOrganizerInvitation,
  type OrganizerMembersRepository,
} from "@/features/organizers/services/organizer-members";
import {
  deleteOrganizerDocument,
  uploadOrganizerDocument,
  upsertOrganizerProfile,
  type OrganizerProfileRecord,
  type OrganizerProfileRepository,
} from "@/features/organizers/services/organizer-profile";
import { rejectOrganizer } from "@/features/organizers/services/review-organizer";
import {
  updateProgramUpdate,
  type UpdateProgramUpdateRepository,
} from "@/features/programs/services/update-update";
import { listOrganizerWithdrawalsData } from "@/features/withdrawals/services/list-withdrawals";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("Organizer audit fixes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.currentUser = null;
    prismaMock.$queryRaw.mockResolvedValue([]);
    prismaMock.$transaction.mockImplementation(
      async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock),
    );
  });

  it("#1 prevents double-approval race in real approveAndPublishInTx", async () => {
    let currentLpjStatus: OrganizerLPJStatus = OrganizerLPJStatus.SUBMITTED;
    prismaMock.organizerLPJSubmission.findUnique.mockImplementation(async () => ({
      id: "lpj_1",
      programId: "prog_1",
      withdrawalId: "wd_1",
      title: "Laporan Tahap 1",
      realizedAmount: { toString: () => "100000" },
      distributedAt: new Date("2026-12-10T00:00:00Z"),
      recipientDescription: "20 keluarga dhuafa di desa",
      activitySummary: "Penyaluran sembako berjalan lancar.",
      evidenceUrls: ["https://example.com/1.jpg"],
      status: currentLpjStatus,
      withdrawal: { id: "wd_1", status: WithdrawalStatus.PAID },
      program: {
        id: "prog_1",
        category: { type: ProgramCategoryType.SEDEKAH },
      },
      organizer: { userId: "org_owner" },
    }));
    prismaMock.withdrawal.aggregate.mockResolvedValue({
      _sum: { amount: { toString: () => "500000" } },
    });
    prismaMock.distribution.aggregate.mockResolvedValue({
      _sum: { amount: { toString: () => "0" } },
    });
    prismaMock.distribution.create.mockResolvedValue({ id: "dist_1" });
    prismaMock.distributionReport.create.mockResolvedValue({ id: "rep_1" });
    prismaMock.organizerLPJSubmission.updateMany.mockImplementation(async () => {
      if (currentLpjStatus !== OrganizerLPJStatus.SUBMITTED) {
        return { count: 0 };
      }
      currentLpjStatus = OrganizerLPJStatus.APPROVED;
      return { count: 1 };
    });

    const admin = { id: "admin_1", role: Role.ADMIN, name: "Admin", email: "a@test.com" };
    const first = await approveOrganizerLpj(admin, { lpjId: "lpj_1" });
    const second = await approveOrganizerLpj(admin, { lpjId: "lpj_1" });

    expect(first).toEqual({
      ok: true,
      distributionId: "dist_1",
      distributionReportId: "rep_1",
    });
    expect(second).toMatchObject({ ok: false, statusCode: 409 });
    expect(prismaMock.distribution.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.distributionReport.create).toHaveBeenCalledTimes(1);
  });

  it("#10 checks LPJ ceiling before uploading evidence files to Cloudinary", async () => {
    const uploadImage = vi.fn();
    const repo: OrganizerLpjRepository = {
      findWithdrawalForLpj: async () => ({
        id: "wd_1",
        programId: "prog_1",
        organizerId: "org_1",
        amount: "500000",
        status: WithdrawalStatus.PAID,
        organizerUserId: "org_user",
        organizerVerificationStatus: VerificationStatus.APPROVED,
      }),
      findLpjById: async () => null,
      getProgramLpjCeilingCents: async () => ({
        totalPaidWithdrawalsCents: 10_000_000n,
        usedOrPendingCents: 9_000_000n,
      }),
      upsertLpjInTx: vi.fn(),
      approveAndPublishInTx: vi.fn(),
      requestRevisionInTx: vi.fn(),
    };

    const res = await saveOrSubmitOrganizerLpj(
      { id: "org_user", role: Role.ORGANIZER },
      {
        withdrawalId: "wd_1",
        title: "Laporan Realisasi Bantuan",
        realizedAmount: "200000",
        distributedAt: "2026-12-12",
        recipientDescription: "15 penerima manfaat di Bekasi",
        activitySummary: "Penyaluran paket sembako dan santunan pendidikan.",
        evidenceUrls: [],
        submitNow: true,
      },
      [{ type: "image/png", size: 16, bytes: new Uint8Array(16) }],
      {},
      { repo, isStorageConfigured: () => true, uploadImage },
    );

    expect(res).toMatchObject({ ok: false, statusCode: 409 });
    expect(uploadImage).not.toHaveBeenCalled();

    const demotedRes = await saveOrSubmitOrganizerLpj(
      { id: "org_user", role: Role.USER },
      {
        withdrawalId: "wd_1",
        title: "Laporan Realisasi Bantuan",
        realizedAmount: "200000",
        distributedAt: "2026-12-12",
        recipientDescription: "15 penerima manfaat di Bekasi",
        activitySummary: "Penyaluran paket sembako dan santunan pendidikan.",
        evidenceUrls: ["https://example.com/1.jpg"],
        submitNow: true,
      },
      [],
      {},
      { repo, isStorageConfigured: () => true, uploadImage },
    );
    expect(demotedRes).toMatchObject({ ok: false, statusCode: 403 });
  });

  it("#2 & #3 lock type/name for APPROVED profile while allowing contact edits and document renewal", async () => {
    const now = new Date("2026-12-17T00:00:00Z");
    let docExpiry: Date | null = null;
    const baseProfile: OrganizerProfileRecord = {
      id: "org_1",
      userId: "user_1",
      type: OrganizerType.INDIVIDUAL,
      name: "Budi Amanah",
      description: "Penyaluran bantuan sosial masyarakat sekitar.",
      phone: "081234567890",
      address: "Jl. Melati No. 12 Jakarta",
      websiteUrl: null,
      logoUrl: null,
      logoPublicId: null,
      verificationStatus: VerificationStatus.APPROVED,
      rejectionReason: null,
      verifiedAt: now,
      verifiedById: "admin_1",
      createdAt: now,
      updatedAt: now,
      documents: [],
    };

    const repo: OrganizerProfileRepository = {
      findByUserId: async () => ({
        ...baseProfile,
        documents: [
          {
            id: "doc_1",
            organizerId: "org_1",
            docType: VerificationDocumentType.ID_CARD,
            storageKey: "key_1",
            resourceType: "image",
            mimeType: "image/jpeg",
            sizeBytes: 1000,
            expiresAt: docExpiry,
            createdAt: now,
          },
        ],
      }),
      upsertProfile: async (_userId, data) => ({
        ...baseProfile,
        description: data.description,
        phone: data.phone,
        address: data.address,
        websiteUrl: data.websiteUrl,
      }),
      addDocument: async (organizerId, _userId, doc) => ({
        id: "doc_2",
        organizerId,
        docType: doc.docType,
        storageKey: doc.storageKey,
        resourceType: doc.resourceType,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        expiresAt: null,
        createdAt: now,
      }),
      findDocumentWithOwner: async () => ({
        id: "doc_1",
        organizerId: "org_1",
        docType: VerificationDocumentType.ID_CARD,
        storageKey: "key_1",
        resourceType: "image",
        mimeType: "image/jpeg",
        sizeBytes: 1000,
        expiresAt: docExpiry,
        createdAt: now,
        organizerUserId: "user_1",
        verificationStatus: VerificationStatus.APPROVED,
      }),
      deleteDocument: vi.fn(),
      logDocumentAccess: vi.fn(),
    };

    const identityChange = await upsertOrganizerProfile(
      "user_1",
      {
        type: OrganizerType.INSTITUTION,
        name: "Yayasan Palsu",
        description: baseProfile.description,
        phone: baseProfile.phone,
        address: baseProfile.address,
      },
      {},
      { repo },
    );
    expect(identityChange).toMatchObject({ ok: false, statusCode: 409 });

    const contactUpdate = await upsertOrganizerProfile(
      "user_1",
      {
        type: OrganizerType.INDIVIDUAL,
        name: "Budi Amanah",
        description: "Aktivitas diperbarui dengan nomor kontak terbaru.",
        phone: "081299998888",
        address: baseProfile.address,
      },
      {},
      { repo },
    );
    expect(contactUpdate.ok).toBe(true);

    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const blockedUpload = await uploadOrganizerDocument(
      "user_1",
      VerificationDocumentType.LEGAL_DOC,
      { type: "image/png", size: pngBytes.length, bytes: pngBytes },
      {},
      { repo, isStorageConfigured: () => true, now: () => now },
    );
    expect(blockedUpload).toMatchObject({ ok: false, statusCode: 409 });

    docExpiry = new Date(now.getTime() + 10 * DAY_MS);
    const renewalUpload = await uploadOrganizerDocument(
      "user_1",
      VerificationDocumentType.LEGAL_DOC,
      { type: "image/png", size: pngBytes.length, bytes: pngBytes },
      {},
      {
        repo,
        isStorageConfigured: () => true,
        now: () => now,
        uploadDocument: async () => ({
          publicId: "new_key",
          resourceType: "image",
        }),
      },
    );
    expect(renewalUpload.ok).toBe(true);

    const deleteExpired = await deleteOrganizerDocument(
      "user_1",
      "doc_1",
      {},
      { repo, deleteAsset: async () => {}, now: () => now },
    );
    expect(deleteExpired).toEqual({ ok: true });
  });

  it("#4 & #5 resolveOrganizerAccessForUser falls back to active institution team when own profile is DRAFT and blocks inactive users", async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      role: Role.USER,
      isActive: true,
      organizerProfile: {
        id: "own_draft",
        name: "Draft Pribadi",
        type: OrganizerType.INDIVIDUAL,
        verificationStatus: VerificationStatus.DRAFT,
      },
      organizerMemberships: [
        {
          memberRole: OrganizerMemberRole.PROGRAM_EDITOR,
          organizer: {
            id: "org_inst",
            name: "Yayasan Terverifikasi",
            type: OrganizerType.INSTITUTION,
            verificationStatus: VerificationStatus.APPROVED,
          },
        },
      ],
    });

    const editorAccess = await resolveOrganizerAccessForUser(
      "editor_1",
      "MANAGE_PROGRAMS",
    );
    expect(editorAccess).toMatchObject({
      organizerId: "org_inst",
      memberRole: OrganizerMemberRole.PROGRAM_EDITOR,
      isOwner: false,
    });

    prismaMock.user.findUnique.mockResolvedValueOnce({
      role: Role.ORGANIZER,
      isActive: false,
      organizerProfile: {
        id: "org_1",
        name: "Nonaktif",
        type: OrganizerType.INSTITUTION,
        verificationStatus: VerificationStatus.APPROVED,
      },
      organizerMemberships: [],
    });
    expect(await resolveOrganizerAccessForUser("inactive_1")).toBeNull();
  });

  it("#6 grants withdrawal proof signed URL to FINANCE_VIEWER and denies PROGRAM_EDITOR", async () => {
    prismaMock.withdrawal.findUnique.mockResolvedValue({
      id: "wd_1",
      organizerId: "org_1",
      proofStorageKey: "proofs/wd_1",
      proofResourceType: "image",
      organizer: { userId: "owner_1" },
    });

    state.currentUser = {
      id: "finance_viewer_1",
      role: Role.USER,
      name: "Finance",
      email: "f@test.com",
    };
    prismaMock.user.findUnique.mockResolvedValueOnce({
      role: Role.USER,
      isActive: true,
      organizerProfile: null,
      organizerMemberships: [
        {
          memberRole: OrganizerMemberRole.FINANCE_VIEWER,
          organizer: {
            id: "org_1",
            name: "Yayasan",
            type: OrganizerType.INSTITUTION,
            verificationStatus: VerificationStatus.APPROVED,
          },
        },
      ],
    });
    const allowedRes = await getWithdrawalProof(
      new Request("http://localhost:3000/api/admin/withdrawals/wd_1/proof"),
      { params: Promise.resolve({ id: "wd_1" }) },
    );
    expect(allowedRes.status).toBe(200);

    state.currentUser = {
      id: "editor_1",
      role: Role.USER,
      name: "Editor",
      email: "e@test.com",
    };
    prismaMock.user.findUnique.mockResolvedValueOnce({
      role: Role.USER,
      isActive: true,
      organizerProfile: null,
      organizerMemberships: [
        {
          memberRole: OrganizerMemberRole.PROGRAM_EDITOR,
          organizer: {
            id: "org_1",
            name: "Yayasan",
            type: OrganizerType.INSTITUTION,
            verificationStatus: VerificationStatus.APPROVED,
          },
        },
      ],
    });
    const deniedRes = await getWithdrawalProof(
      new Request("http://localhost:3000/api/admin/withdrawals/wd_1/proof"),
      { params: Promise.resolve({ id: "wd_1" }) },
    );
    expect(deniedRes.status).toBe(403);
  });

  it("#13 rejects oversized document before reading buffer and enforces upload rate limit", async () => {
    state.currentUser = {
      id: "upload_user_1",
      role: Role.USER,
      name: "User",
      email: "u@test.com",
    };

    const arrayBufferSpy = vi.fn(async () => new ArrayBuffer(8));
    const hugeFile = new File(["x"], "huge.pdf", { type: "application/pdf" });
    Object.defineProperty(hugeFile, "size", { value: 6 * 1024 * 1024 });
    Object.defineProperty(hugeFile, "arrayBuffer", { value: arrayBufferSpy });

    const fakeFormData = new FormData();
    fakeFormData.set("docType", VerificationDocumentType.ID_CARD);
    const req = new Request("http://localhost:3000/api/organizer/documents", {
      method: "POST",
    });
    vi.spyOn(req, "formData").mockResolvedValue({
      get: (key: string) =>
        key === "docType" ? VerificationDocumentType.ID_CARD : hugeFile,
    } as unknown as FormData);

    const tooLargeRes = await postOrganizerDocument(req);
    expect(tooLargeRes.status).toBe(400);
    expect(arrayBufferSpy).not.toHaveBeenCalled();

    state.currentUser = {
      id: "rate_limit_user",
      role: Role.USER,
      name: "RL",
      email: "rl@test.com",
    };
    let lastStatus = 200;
    for (let i = 0; i < 16; i++) {
      const emptyReq = new Request(
        "http://localhost:3000/api/organizer/documents",
        { method: "POST" },
      );
      vi.spyOn(emptyReq, "formData").mockResolvedValue(fakeFormData);
      const res = await postOrganizerDocument(emptyReq);
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("#7 & #14 enforce tx-level cap, block revoked organizer acceptance, and prevent multi-org active conflict", async () => {
    const repo: OrganizerMembersRepository = {
      findOwnedOrganizer: async () => ({
        id: "org_1",
        name: "Yayasan 1",
        type: OrganizerType.INSTITUTION,
        verificationStatus: VerificationStatus.APPROVED,
        userRole: Role.ORGANIZER,
      }),
      findActiveUserByEmail: async () => ({
        id: "target_1",
        name: "Target",
        email: "target@test.com",
        isActive: true,
      }),
      findMembershipByOrganizerAndUser: async () => null,
      countNonRevokedMembers: async () => 5,
      hasOtherActiveOrganizerAccess: async () => true,
      inviteInTx: vi.fn(),
      findMembershipById: async () => ({
        id: "mem_1",
        organizerId: "org_1",
        organizerName: "Yayasan 1",
        organizerUserId: "owner_1",
        organizerType: OrganizerType.INSTITUTION,
        organizerVerificationStatus: VerificationStatus.REJECTED,
        organizerOwnerActive: true,
        userId: "target_1",
        memberRole: OrganizerMemberRole.PROGRAM_EDITOR,
        status: OrganizerMemberStatus.INVITED,
      }),
      respondInvitationInTx: vi.fn(),
      updateRoleInTx: vi.fn(),
      revokeInTx: vi.fn(),
    };

    const multiOrgInvite = await inviteOrganizerMember(
      { id: "owner_1", role: Role.ORGANIZER },
      { email: "target@test.com", memberRole: OrganizerMemberRole.PROGRAM_EDITOR },
      {},
      { repo },
    );
    expect(multiOrgInvite).toMatchObject({ ok: false, statusCode: 409 });

    const txConflictInvite = await inviteOrganizerMember(
      { id: "owner_1", role: Role.ORGANIZER },
      { email: "target@test.com", memberRole: OrganizerMemberRole.PROGRAM_EDITOR },
      {},
      {
        repo: {
          ...repo,
          hasOtherActiveOrganizerAccess: async () => false,
          inviteInTx: async () => ({
            conflict: true,
            message: "Maksimal 10 operator aktif/diundang per lembaga.",
          }),
        },
      },
    );
    expect(txConflictInvite).toMatchObject({ ok: false, statusCode: 409 });

    const acceptRevokedOrg = await respondOrganizerInvitation(
      { id: "target_1", role: Role.USER },
      "mem_1",
      true,
      {},
      { repo },
    );
    expect(acceptRevokedOrg).toMatchObject({ ok: false, statusCode: 409 });

    const acceptDemotedOwner = await respondOrganizerInvitation(
      { id: "target_1", role: Role.USER },
      "mem_1",
      true,
      {},
      {
        repo: {
          ...repo,
          hasOtherActiveOrganizerAccess: async () => false,
          findMembershipById: async () => ({
            id: "mem_1",
            organizerId: "org_1",
            organizerName: "Yayasan 1",
            organizerUserId: "owner_1",
            organizerType: OrganizerType.INSTITUTION,
            organizerVerificationStatus: VerificationStatus.APPROVED,
            organizerOwnerActive: true,
            organizerOwnerRole: Role.USER,
            userId: "target_1",
            memberRole: OrganizerMemberRole.PROGRAM_EDITOR,
            status: OrganizerMemberStatus.INVITED,
          }),
        },
      },
    );
    expect(acceptDemotedOwner).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("#15 downgrades ORGANIZER role to USER/FUNDRAISER on revocation without touching ADMIN", async () => {
    prismaMock.organizerProfile.findUnique.mockResolvedValueOnce({
      id: "org_1",
      userId: "user_org",
      name: "Yayasan A",
      verificationStatus: VerificationStatus.APPROVED,
      user: { role: Role.ORGANIZER },
      _count: { programs: 0 },
    });
    prismaMock.user.findUnique.mockResolvedValueOnce({
      role: Role.ORGANIZER,
      fundraiserProfile: { isActive: true },
    });
    prismaMock.program.findMany.mockResolvedValueOnce([]);

    const res = await rejectOrganizer(
      { id: "admin_1", role: Role.ADMIN },
      "org_1",
      "Legalitas lembaga sudah tidak berlaku lagi.",
    );
    expect(res).toEqual({ ok: true, warning: undefined });
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "user_org" },
      data: {
        role: Role.FUNDRAISER,
        tokenVersion: { increment: 1 },
      },
    });
    expect(prismaMock.organizerMember.updateMany).toHaveBeenCalledTimes(1);

    prismaMock.organizerProfile.findUnique.mockResolvedValueOnce({
      id: "org_2",
      userId: "user_org_2",
      name: "Yayasan B",
      verificationStatus: VerificationStatus.APPROVED,
      user: { role: Role.ORGANIZER },
      _count: { programs: 1 },
    });
    prismaMock.user.findUnique.mockResolvedValueOnce({
      role: Role.ORGANIZER,
      fundraiserProfile: null,
    });
    prismaMock.program.findMany.mockResolvedValueOnce([
      { id: "prog_active_1", status: ProgramStatus.ACTIVE },
    ]);

    const revokeWithPrograms = await rejectOrganizer(
      { id: "admin_1", role: Role.ADMIN },
      "org_2",
      "Terjadi pelanggaran berat pada program berjalan.",
    );
    expect(revokeWithPrograms.ok).toBe(true);
    if (revokeWithPrograms.ok) {
      expect(revokeWithPrograms.warning).toContain("otomatis ditangguhkan");
    }
    expect(prismaMock.program.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["prog_active_1"] } },
      data: {
        status: ProgramStatus.SUSPENDED,
        rejectionReason:
          "Verifikasi organizer dicabut: Terjadi pelanggaran berat pada program berjalan.",
      },
    });
  });

  it("#16 blocks editing hidden program updates", async () => {
    const repo: UpdateProgramUpdateRepository = {
      findById: async () => ({
        id: "upd_1",
        programId: "prog_1",
        title: "Kabar Lama",
        content: "<p>Isi kabar lama yang cukup panjang.</p>",
        isHidden: true,
        programOrganizerId: "org_1",
        programStatus: ProgramStatus.ACTIVE,
      }),
      updateInTx: vi.fn(),
    };

    const res = await updateProgramUpdate(
      { id: "org_1", userId: "user_1" },
      "upd_1",
      {
        title: "Kabar Baru",
        content: "<p>Isi kabar baru minimal dua puluh karakter.</p>",
      },
      {},
      { repo },
    );
    expect(res).toMatchObject({ ok: false, statusCode: 409 });
    expect(repo.updateInTx).not.toHaveBeenCalled();
  });

  it("#12 computes organizer withdrawal balances via batched groupBy queries", async () => {
    prismaMock.program.findMany.mockResolvedValue([
      {
        id: "prog_sedekah",
        title: "Sedekah Pangan",
        status: ProgramStatus.ACTIVE,
        category: { type: ProgramCategoryType.SEDEKAH },
      },
      {
        id: "prog_zakat",
        title: "Zakat Maal",
        status: ProgramStatus.ACTIVE,
        category: { type: ProgramCategoryType.ZAKAT },
      },
    ]);
    prismaMock.withdrawal.findMany.mockResolvedValue([]);
    prismaMock.financialLedger.groupBy
      .mockResolvedValueOnce([
        {
          programId: "prog_sedekah",
          _sum: { amount: { toString: () => "500000" } },
        },
      ])
      .mockResolvedValueOnce([
        {
          programId: "prog_zakat",
          _sum: { amount: { toString: () => "300000" } },
        },
      ]);
    prismaMock.withdrawal.groupBy.mockResolvedValue([
      {
        programId: "prog_sedekah",
        _sum: { amount: { toString: () => "150000" } },
      },
    ]);

    const data = await listOrganizerWithdrawalsData("org_1");
    expect(prismaMock.financialLedger.groupBy).toHaveBeenCalledTimes(2);
    expect(prismaMock.withdrawal.groupBy).toHaveBeenCalledTimes(1);
    expect(data.programs).toEqual([
      expect.objectContaining({
        id: "prog_sedekah",
        netDonationLedger: "500000",
        reservedWithdrawals: "150000",
        availableBalance: "350000",
      }),
      expect.objectContaining({
        id: "prog_zakat",
        netDonationLedger: "300000",
        reservedWithdrawals: "0",
        availableBalance: "300000",
      }),
    ]);
    expect(FundType.ZAKAT).toBe("ZAKAT");
    expect(LedgerEntryType.ZAKAT_IN).toBe("ZAKAT_IN");
  });
});
