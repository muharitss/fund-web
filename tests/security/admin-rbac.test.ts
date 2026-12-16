import { AdminSubRole, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { createLedgerAdjustment } from "@/features/ledger/services/create-adjustment";
import { getOrganizerDocumentSignedUrl } from "@/features/organizers/services/organizer-profile";
import { approveOrganizer } from "@/features/organizers/services/review-organizer";
import { moderatePrayer } from "@/features/prayers/services/moderate-prayer";
import { approveProgram } from "@/features/programs/services/review-program";
import {
  changeAdminSubRole,
  changeUserRole,
  type ChangeRoleRepository,
} from "@/features/users/services/change-role";
import { markWithdrawalPaid } from "@/features/withdrawals/services/mark-paid";
import { approveWithdrawal } from "@/features/withdrawals/services/review-withdrawal";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission, resolveAdminSubRole } from "@/lib/auth/permissions";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

const SUPER_ADMIN: CurrentUser = {
  id: "adm-super",
  role: Role.ADMIN,
  adminSubRole: AdminSubRole.SUPER_ADMIN,
  name: "Super Admin",
};

const FINANCE: CurrentUser = {
  id: "adm-fin",
  role: Role.ADMIN,
  adminSubRole: AdminSubRole.FINANCE,
  name: "Bendahara",
};

const VERIFIER: CurrentUser = {
  id: "adm-ver",
  role: Role.ADMIN,
  adminSubRole: AdminSubRole.VERIFIER,
  name: "Verifikator",
};

const MODERATOR: CurrentUser = {
  id: "adm-mod",
  role: Role.ADMIN,
  adminSubRole: AdminSubRole.MODERATOR,
  name: "Moderator",
};

describe("Admin RBAC granular segregation of duties", () => {
  it("resolves legacy ADMIN without explicit adminSubRole as SUPER_ADMIN", () => {
    const legacyAdmin: CurrentUser = { id: "legacy", role: Role.ADMIN };
    expect(resolveAdminSubRole(legacyAdmin)).toBe(AdminSubRole.SUPER_ADMIN);
    expect(hasAdminPermission(legacyAdmin, "USERS_MANAGE")).toBe(true);
    expect(hasAdminPermission(legacyAdmin, "FINANCE_MANAGE")).toBe(true);
    expect(hasAdminPermission(legacyAdmin, "VERIFIER_MANAGE")).toBe(true);
    expect(hasAdminPermission(legacyAdmin, "MODERATOR_MANAGE")).toBe(true);
  });

  it("blocks FINANCE (403) from approving organizer, approving program, or reading private organizer docs", async () => {
    const orgRes = await approveOrganizer(FINANCE, "org-1");
    expect(orgRes).toMatchObject({ ok: false, statusCode: 403 });

    const progRes = await approveProgram(FINANCE, "prog-1");
    expect(progRes).toMatchObject({ ok: false, statusCode: 403 });

    const docRes = await getOrganizerDocumentSignedUrl(
      FINANCE,
      "doc-1",
      {},
      {
        repo: {
          findByUserId: vi.fn(),
          upsertProfile: vi.fn(),
          addDocument: vi.fn(),
          findDocumentWithOwner: async () => ({
            id: "doc-1",
            organizerId: "org-1",
            docType: "ID_CARD",
            storageKey: "private/doc",
            resourceType: "image",
            mimeType: "image/png",
            sizeBytes: 1000,
            createdAt: new Date(),
            organizerUserId: "owner-1",
            verificationStatus: "SUBMITTED",
          }),
          deleteDocument: vi.fn(),
          logDocumentAccess: vi.fn(),
        },
        isStorageConfigured: () => true,
        signDocumentUrl: () => "https://signed.example/doc",
      },
    );
    expect(docRes).toMatchObject({ ok: false, statusCode: 403 });
  });

  it("blocks VERIFIER (403) from approving/paying withdrawal or creating FinancialLedger adjustment", async () => {
    const approveWd = await approveWithdrawal(VERIFIER, "wd-1");
    expect(approveWd).toMatchObject({ ok: false, statusCode: 403 });

    const payWd = await markWithdrawalPaid(VERIFIER, {
      withdrawalId: "wd-1",
      transferReference: "TRF-001",
      paidAt: "2026-12-16",
    });
    expect(payWd).toMatchObject({ ok: false, statusCode: 403 });

    const adj = await createLedgerAdjustment(VERIFIER, {
      entryType: "ADJUSTMENT",
      amount: "10000",
      referenceType: "DONATION",
      referenceId: "don-1",
      reason: "Koreksi pengujian verifikator",
    });
    expect(adj).toMatchObject({ ok: false, statusCode: 403 });
  });

  it("blocks MODERATOR (403) from private organizer docs, financial operations, and user role changes, while allowing prayer moderation", async () => {
    const adj = await createLedgerAdjustment(MODERATOR, {
      entryType: "ADJUSTMENT",
      amount: "10000",
      referenceType: "DONATION",
      referenceId: "don-1",
      reason: "Percobaan koreksi moderator",
    });
    expect(adj).toMatchObject({ ok: false, statusCode: 403 });

    const wd = await approveWithdrawal(MODERATOR, "wd-1");
    expect(wd).toMatchObject({ ok: false, statusCode: 403 });

    const roleChange = await changeUserRole(MODERATOR, {
      userId: "u-1",
      newRole: Role.ADMIN,
      reason: "Promosi tidak sah oleh moderator",
    });
    expect(roleChange).toMatchObject({ ok: false, statusCode: 403 });

    const prayerRes = await moderatePrayer(
      MODERATOR,
      { prayerId: "pr-1", nextStatus: "APPROVED" },
      {},
      {
        repo: {
          findById: async () => ({
            id: "pr-1",
            status: "PENDING",
            donationStatus: "PAID",
            programSlug: "wakaf-sumur",
          }),
          updateInTx: async () => undefined,
        },
      },
    );
    expect(prayerRes).toMatchObject({ ok: true, programSlug: "wakaf-sumur" });
  });

  it("prevents revoking the last active SUPER_ADMIN and records ADMIN_SUBROLE_CHANGED for valid updates", async () => {
    const lastSuperRepo: ChangeRoleRepository = {
      findTarget: async () => ({
        id: "other-super",
        role: Role.ADMIN,
        adminSubRole: AdminSubRole.SUPER_ADMIN,
        isActive: true,
        hasApprovedOrganizer: false,
        hasFundraiserProfile: false,
      }),
      findActorPasswordHash: async () => "hash",
      applyRoleChangeInTx: vi.fn(),
      applySubRoleChangeInTx: async () => ({
        ok: false,
        statusCode: 409,
        message: "Tidak dapat mencabut hak Super Admin aktif terakhir.",
      }),
    };

    const blocked = await changeAdminSubRole(
      SUPER_ADMIN,
      {
        userId: "other-super",
        newSubRole: AdminSubRole.FINANCE,
        reason: "Turunkan Super Admin terakhir",
      },
      {},
      { repo: lastSuperRepo },
    );
    expect(blocked).toMatchObject({ ok: false, statusCode: 409 });

    const selfDemote = await changeAdminSubRole(
      SUPER_ADMIN,
      {
        userId: SUPER_ADMIN.id,
        newSubRole: AdminSubRole.FINANCE,
        reason: "Turunkan diri sendiri ke finance",
      },
      {},
      { repo: lastSuperRepo },
    );
    expect(selfDemote).toMatchObject({ ok: false, statusCode: 409 });

    const applySubRoleChangeInTx = vi.fn().mockResolvedValue({ ok: true });
    const okRepo: ChangeRoleRepository = {
      ...lastSuperRepo,
      applySubRoleChangeInTx,
    };

    const updated = await changeAdminSubRole(
      SUPER_ADMIN,
      {
        userId: "other-super",
        newSubRole: AdminSubRole.FINANCE,
        reason: "Penugasan bendahara khusus operasional",
      },
      { ip: "127.0.0.1" },
      { repo: okRepo },
    );
    expect(updated).toEqual({ ok: true });
    expect(applySubRoleChangeInTx).toHaveBeenCalledWith({
      targetId: "other-super",
      prevSubRole: AdminSubRole.SUPER_ADMIN,
      newSubRole: AdminSubRole.FINANCE,
      reason: "Penugasan bendahara khusus operasional",
      actorId: SUPER_ADMIN.id,
      ip: "127.0.0.1",
    });
  });
});
