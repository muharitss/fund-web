import {
  OrganizerMemberRole,
  OrganizerMemberStatus,
  OrganizerType,
  Role,
  VerificationStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  hasOrganizerPermission,
  inviteOrganizerMember,
  respondOrganizerInvitation,
  revokeOrganizerMember,
  updateOrganizerMemberRole,
  type OrganizerMembersRepository,
} from "@/features/organizers/services/organizer-members";
import { createOrganizerProgram } from "@/features/programs/services/create-program";
import { requestWithdrawal } from "@/features/withdrawals/services/request-withdrawal";

const OWNER_USER = {
  id: "owner-1",
  role: Role.ORGANIZER,
  name: "Ketua Yayasan",
  email: "owner@lembaga.org",
};
const EDITOR_USER = {
  id: "editor-1",
  role: Role.USER,
  name: "Operator Program",
  email: "editor@lembaga.org",
};

function makeTeamRepo(
  overrides: Partial<OrganizerMembersRepository> = {},
): OrganizerMembersRepository {
  return {
    findOwnedOrganizer: async () => ({
      id: "org-1",
      name: "Yayasan Cahaya",
      type: OrganizerType.INSTITUTION,
      verificationStatus: VerificationStatus.APPROVED,
      userRole: Role.ORGANIZER,
    }),
    findActiveUserByEmail: async () => ({
      id: EDITOR_USER.id,
      name: EDITOR_USER.name,
      email: EDITOR_USER.email,
      isActive: true,
    }),
    findMembershipByOrganizerAndUser: async () => null,
    countNonRevokedMembers: async () => 1,
    inviteInTx: async () => ({ id: "mem-1" }),
    findMembershipById: async () => ({
      id: "mem-1",
      organizerId: "org-1",
      organizerName: "Yayasan Cahaya",
      organizerUserId: OWNER_USER.id,
      userId: EDITOR_USER.id,
      memberRole: OrganizerMemberRole.PROGRAM_EDITOR,
      status: OrganizerMemberStatus.INVITED,
    }),
    respondInvitationInTx: async () => undefined,
    updateRoleInTx: async () => undefined,
    revokeInTx: async () => undefined,
    ...overrides,
  };
}

describe("Organizer Team RBAC (Co-Manager)", () => {
  it("blocks INDIVIDUAL or unapproved organizers and enforces 10-member cap", async () => {
    const individualRepo = makeTeamRepo({
      findOwnedOrganizer: async () => ({
        id: "org-ind",
        name: "Individu",
        type: OrganizerType.INDIVIDUAL,
        verificationStatus: VerificationStatus.APPROVED,
        userRole: Role.ORGANIZER,
      }),
    });
    const indRes = await inviteOrganizerMember(
      OWNER_USER,
      { email: EDITOR_USER.email, memberRole: OrganizerMemberRole.PROGRAM_EDITOR },
      {},
      { repo: individualRepo },
    );
    expect(indRes).toMatchObject({ ok: false, statusCode: 403 });

    const capRepo = makeTeamRepo({ countNonRevokedMembers: async () => 10 });
    const capRes = await inviteOrganizerMember(
      OWNER_USER,
      { email: EDITOR_USER.email, memberRole: OrganizerMemberRole.PROGRAM_EDITOR },
      {},
      { repo: capRepo },
    );
    expect(capRes).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("supports invite -> accept -> role update -> revoke flow", async () => {
    const inviteInTx = vi.fn().mockResolvedValue({ id: "mem-1" });
    const respondInvitationInTx = vi.fn().mockResolvedValue(undefined);
    const updateRoleInTx = vi.fn().mockResolvedValue(undefined);
    const revokeInTx = vi.fn().mockResolvedValue(undefined);

    const repo = makeTeamRepo({
      inviteInTx,
      respondInvitationInTx,
      updateRoleInTx,
      revokeInTx,
    });

    const invited = await inviteOrganizerMember(
      OWNER_USER,
      { email: EDITOR_USER.email, memberRole: OrganizerMemberRole.PROGRAM_EDITOR },
      {},
      { repo },
    );
    expect(invited).toEqual({ ok: true, membershipId: "mem-1" });

    const accepted = await respondOrganizerInvitation(
      EDITOR_USER,
      "mem-1",
      true,
      {},
      { repo },
    );
    expect(accepted).toEqual({ ok: true });

    const activeRepo = makeTeamRepo({
      findMembershipById: async () => ({
        id: "mem-1",
        organizerId: "org-1",
        organizerName: "Yayasan Cahaya",
        organizerUserId: OWNER_USER.id,
        userId: EDITOR_USER.id,
        memberRole: OrganizerMemberRole.PROGRAM_EDITOR,
        status: OrganizerMemberStatus.ACTIVE,
      }),
      updateRoleInTx,
      revokeInTx,
    });

    const roleUpdated = await updateOrganizerMemberRole(
      OWNER_USER,
      { membershipId: "mem-1", memberRole: OrganizerMemberRole.FINANCE_VIEWER },
      {},
      { repo: activeRepo },
    );
    expect(roleUpdated).toEqual({ ok: true });

    const revoked = await revokeOrganizerMember(
      OWNER_USER,
      "mem-1",
      {},
      { repo: activeRepo },
    );
    expect(revoked).toEqual({ ok: true });
    expect(revokeInTx).toHaveBeenCalledTimes(1);
  });

  it("enforces role permissions on program creation, updates, and withdrawals", async () => {
    expect(hasOrganizerPermission(OrganizerMemberRole.PROGRAM_EDITOR, "MANAGE_PROGRAMS")).toBe(true);
    expect(hasOrganizerPermission(OrganizerMemberRole.PROGRAM_EDITOR, "MANAGE_UPDATES")).toBe(true);
    expect(hasOrganizerPermission(OrganizerMemberRole.PROGRAM_EDITOR, "MANAGE_WITHDRAWALS")).toBe(false);
    expect(hasOrganizerPermission(OrganizerMemberRole.PROGRAM_EDITOR, "MANAGE_PROFILE")).toBe(false);
    expect(hasOrganizerPermission(OrganizerMemberRole.FINANCE_VIEWER, "VIEW_FINANCE")).toBe(true);
    expect(hasOrganizerPermission(OrganizerMemberRole.FINANCE_VIEWER, "MANAGE_PROGRAMS")).toBe(false);

    const financeViewerCreate = await createOrganizerProgram(
      "finance-viewer-1",
      {
        title: "Program Test",
        categoryId: "cat-1",
        summary: "Ringkasan program test minimal dua puluh karakter.",
        description: "Deskripsi lengkap program test yang panjangnya cukup.",
        targetAmount: "1000000",
        startDate: "2026-12-16",
      },
      null,
      {},
      {
        repo: {
          findVerifiedOrganizerByUserId: async () => ({
            id: "org-1",
            userRole: Role.ORGANIZER,
            verificationStatus: VerificationStatus.APPROVED,
            memberRole: OrganizerMemberRole.FINANCE_VIEWER,
          }),
          categoryExists: async () => true,
          slugExists: async () => false,
          createDraftProgram: async () => ({ id: "p-1", slug: "p-1" }),
        },
      },
    );
    expect(financeViewerCreate).toMatchObject({ ok: false, statusCode: 403 });

    const editorWithdrawal = await requestWithdrawal(EDITOR_USER, {
      programId: "prog-1",
      amount: "100000",
      purpose: "Pencairan tidak boleh oleh operator editor",
      bankName: "BSI",
      accountNumber: "1234567890",
      accountHolder: "Operator",
    });
    expect(editorWithdrawal).toMatchObject({ ok: false, statusCode: 403 });
  });
});
