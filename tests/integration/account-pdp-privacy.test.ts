import {
  AuditActorType,
  DonationStatus,
  FundType,
  LedgerEntryType,
  PrayerStatus,
  ProgramCategoryType,
  ProgramStatus,
  Role,
  ZakatType,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import {
  verifyFinancialInvariants,
  type FinanceVerifyClient,
} from "@/features/ledger/services/verify-invariants";
import {
  anonymizeUserAccount,
  type AnonymizeAccountRepository,
  type AnonymizeUserRecord,
} from "@/features/users/services/anonymize-account";
import {
  exportPersonalData,
  handleExportPersonalDataRequest,
  type ExportPersonalDataRecord,
  type ExportPersonalDataRepository,
} from "@/features/users/services/export-personal-data";
import { hashPassword } from "@/lib/auth/password";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn() },
  program: { count: vi.fn() },
  withdrawal: { count: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

describe("UU PDP compliance: personal data export & account anonymization", () => {
  it("exports structured personal data without sensitive auth secrets and enforces 401/429 guards", async () => {
    const unauthRes = await handleExportPersonalDataRequest(
      new Request("http://localhost:3000/api/account/export-data"),
      { getCurrentUser: async () => null },
    );
    expect(unauthRes.status).toBe(401);

    const record: ExportPersonalDataRecord = {
      id: "usr_1",
      name: "Ahmad Muzakki",
      email: "ahmad@example.com",
      emailVerified: new Date("2026-12-01T00:00:00Z"),
      image: "https://res.cloudinary.com/demo/image/upload/avatar.png",
      role: "USER",
      isActive: true,
      createdAt: new Date("2026-12-01T00:00:00Z"),
      updatedAt: new Date("2026-12-10T00:00:00Z"),
      profile: {
        phone: "081234567890",
        address: "Jl. Masjid No. 1",
        bio: "Donatur rutin",
        updatedAt: new Date("2026-12-10T00:00:00Z"),
      },
      notificationPreference: {
        emailReceipt: true,
        emailProgramUpdate: true,
        emailReminder: false,
        whatsappOptIn: false,
        updatedAt: new Date("2026-12-10T00:00:00Z"),
      },
      donations: [
        {
          orderId: "DON-20261210-ABCDEFGHIJ",
          donorName: "Ahmad Muzakki",
          donorEmail: "ahmad@example.com",
          donorPhone: "081234567890",
          onBehalfOf: null,
          amount: { toString: () => "150000.00" },
          isAnonymous: false,
          message: "Semoga berkah",
          status: "PAID",
          paidAt: new Date("2026-12-10T01:00:00Z"),
          createdAt: new Date("2026-12-10T00:55:00Z"),
          program: { slug: "bantu-quran", title: "Bantu Mushaf Quran" },
        },
      ],
      zakatTransactions: [
        {
          orderId: "ZKT-20261210-ABCDEFGHIJ",
          muzakkiName: "Ahmad Muzakki",
          muzakkiEmail: "ahmad@example.com",
          muzakkiPhone: "081234567890",
          zakatType: "INCOME",
          amount: { toString: () => "250000.00" },
          status: "PAID",
          paidAt: new Date("2026-12-10T02:00:00Z"),
          isAnonymous: false,
          createdAt: new Date("2026-12-10T01:55:00Z"),
        },
      ],
      fidyahTransactions: [],
      programBookmarks: [
        {
          createdAt: new Date("2026-12-05T00:00:00Z"),
          program: { slug: "bantu-quran", title: "Bantu Mushaf Quran" },
        },
      ],
      worshipReminders: [],
      notifications: [
        {
          type: "PAYMENT_PAID",
          category: "TRANSACTION",
          title: "Donasi berhasil",
          body: "Terima kasih atas donasi Anda.",
          actionUrl: "/donasi/status/DON-20261210-ABCDEFGHIJ",
          readAt: null,
          createdAt: new Date("2026-12-10T01:01:00Z"),
        },
      ],
      organizerProfile: null,
      fundraiserProfile: null,
    };

    const auditSpy = vi.fn(async () => {});
    const repo: ExportPersonalDataRepository = {
      findUserPersonalData: async (id) => (id === "usr_1" ? record : null),
      recordExportAudit: auditSpy,
    };

    const payload = await exportPersonalData(
      "usr_1",
      { ip: "203.0.113.5", now: new Date("2026-12-16T10:00:00Z") },
      { repo },
    );
    expect(payload).not.toBeNull();
    expect(payload!.account.email).toBe("ahmad@example.com");
    expect(payload!.donations).toHaveLength(1);
    expect(payload!.zakatTransactions).toHaveLength(1);
    expect(auditSpy).toHaveBeenCalledWith({ userId: "usr_1", ip: "203.0.113.5" });

    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("passwordHash");
    expect(serialized).not.toContain("tokenVersion");
    expect(serialized).not.toContain("imagePublicId");

    const store = new MemoryRateLimitStore();
    const okRes = await handleExportPersonalDataRequest(
      new Request("http://localhost:3000/api/account/export-data"),
      {
        getCurrentUser: async () => ({ id: "usr_1", role: Role.USER }),
        rateLimitStore: store,
        exportData: async () => payload,
      },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Content-Disposition")).toContain(
      'attachment; filename="data-pribadi-fund-zakat-2026-12-16.json"',
    );
    expect(okRes.headers.get("Cache-Control")).toBe("private, no-store");

    for (let i = 0; i < 4; i++) {
      await handleExportPersonalDataRequest(
        new Request("http://localhost:3000/api/account/export-data"),
        {
          getCurrentUser: async () => ({ id: "usr_1", role: Role.USER }),
          rateLimitStore: store,
          exportData: async () => payload,
        },
      );
    }
    const rateLimitedRes = await handleExportPersonalDataRequest(
      new Request("http://localhost:3000/api/account/export-data"),
      {
        getCurrentUser: async () => ({ id: "usr_1", role: Role.USER }),
        rateLimitStore: store,
        exportData: async () => payload,
      },
    );
    expect(rateLimitedRes.status).toBe(429);
    expect(Number(rateLimitedRes.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(rateLimitedRes.headers.get("X-RateLimit-Remaining")).toBe("0");
  });

  it("blocks invalid password/confirmation, sole super admin, and organizer with active obligations", async () => {
    const passwordHash = await hashPassword("Secret1234");
    const store = new MemoryRateLimitStore();

    const makeRepo = (
      user: AnonymizeUserRecord,
      outcome: Awaited<ReturnType<AnonymizeAccountRepository["executeAnonymizationTx"]>>,
    ): AnonymizeAccountRepository => ({
      findUserAuth: async () => user,
      executeAnonymizationTx: async () => outcome,
    });

    const badConfirm = await anonymizeUserAccount(
      "usr_1",
      { currentPassword: "Secret1234", confirmationText: "SALAH" },
      "127.0.0.1",
      {
        rateLimitStore: store,
        repo: makeRepo(
          {
            id: "usr_1",
            role: Role.USER,
            adminSubRole: null,
            passwordHash,
            imagePublicId: null,
            isActive: true,
          },
          { ok: true, imagePublicId: null },
        ),
      },
    );
    expect(badConfirm.ok).toBe(false);
    if (!badConfirm.ok) expect(badConfirm.statusCode).toBe(400);

    const badPw = await anonymizeUserAccount(
      "usr_1",
      { currentPassword: "WrongPassword1", confirmationText: "HAPUS AKUN SAYA" },
      "127.0.0.1",
      {
        rateLimitStore: store,
        repo: makeRepo(
          {
            id: "usr_1",
            role: Role.USER,
            adminSubRole: null,
            passwordHash,
            imagePublicId: null,
            isActive: true,
          },
          { ok: true, imagePublicId: null },
        ),
      },
    );
    expect(badPw.ok).toBe(false);
    if (!badPw.ok) expect(badPw.statusCode).toBe(401);

    const soleAdmin = await anonymizeUserAccount(
      "adm_1",
      { currentPassword: "Secret1234", confirmationText: "HAPUS AKUN SAYA" },
      "127.0.0.1",
      {
        rateLimitStore: new MemoryRateLimitStore(),
        repo: makeRepo(
          {
            id: "adm_1",
            role: Role.ADMIN,
            adminSubRole: null,
            passwordHash,
            imagePublicId: null,
            isActive: true,
          },
          {
            ok: false,
            statusCode: 409,
            message: "Tidak dapat menutup akun Super Admin aktif terakhir.",
          },
        ),
      },
    );
    expect(soleAdmin.ok).toBe(false);
    if (!soleAdmin.ok) expect(soleAdmin.statusCode).toBe(409);

    const activeOrg = await anonymizeUserAccount(
      "org_1",
      { currentPassword: "Secret1234", confirmationText: "HAPUS AKUN SAYA" },
      "127.0.0.1",
      {
        rateLimitStore: new MemoryRateLimitStore(),
        repo: makeRepo(
          {
            id: "org_1",
            role: Role.ORGANIZER,
            adminSubRole: null,
            passwordHash,
            imagePublicId: null,
            isActive: true,
          },
          {
            ok: false,
            statusCode: 409,
            message: "Penyelenggara masih memiliki program aktif.",
          },
        ),
      },
    );
    expect(activeOrg.ok).toBe(false);
    if (!activeOrg.ok) expect(activeOrg.statusCode).toBe(409);
  });

  it("anonymizes user PII while keeping financial transactions & ledger immutable and passing finance invariants", async () => {
    const passwordHash = await hashPassword("Secret1234");
    const dbState = {
      user: {
        id: "usr_donor_1",
        name: "Budi Santoso",
        email: "budi@example.com",
        passwordHash,
        image: "https://res.cloudinary.com/demo/image/upload/avatars/budi.jpg",
        imagePublicId: "avatars/budi",
        role: Role.USER,
        adminSubRole: null,
        isActive: true,
        tokenVersion: 1,
      },
      profile: {
        userId: "usr_donor_1",
        phone: "081234567890",
        address: "Jl. Merdeka 10",
        bio: "Bio pribadi",
      },
      donations: [
        {
          id: "don_1",
          orderId: "DON-20261215-ABCDEFGHIJ",
          programId: "prog_1",
          userId: "usr_donor_1",
          donorName: "Budi Santoso",
          donorEmail: "budi@example.com",
          donorPhone: "081234567890",
          amount: "200000.00",
          status: DonationStatus.PAID,
          paidAt: new Date("2026-12-15T10:00:00Z"),
          isAnonymous: false,
          isDemo: false,
          fundraiserReferralId: null,
        },
      ],
      prayers: [
        {
          id: "pray_1",
          donationId: "don_1",
          displayName: "Budi Santoso",
          isAnonymous: false,
          status: PrayerStatus.APPROVED,
        },
      ],
      zakatTransactions: [
        {
          id: "zkt_1",
          orderId: "ZKT-20261215-ABCDEFGHIJ",
          userId: "usr_donor_1",
          muzakkiName: "Budi Santoso",
          muzakkiEmail: "budi@example.com",
          muzakkiPhone: "081234567890",
          zakatType: ZakatType.INCOME,
          amount: "300000.00",
          status: DonationStatus.PAID,
          paidAt: new Date("2026-12-15T11:00:00Z"),
          isAnonymous: false,
          isDemo: false,
        },
      ],
      programs: [
        {
          id: "prog_1",
          slug: "beasiswa-tahfidz",
          collectedAmount: "200000.00",
          donorCount: 1,
          status: ProgramStatus.ACTIVE,
          category: { type: ProgramCategoryType.SEDEKAH },
        },
      ],
      ledgers: [
        {
          id: "led_1",
          entryType: LedgerEntryType.DONATION_IN,
          fundType: FundType.DONATION,
          amount: "200000.00",
          programId: "prog_1",
          referenceType: "DONATION",
          referenceId: "don_1",
        },
        {
          id: "led_2",
          entryType: LedgerEntryType.ZAKAT_IN,
          fundType: FundType.ZAKAT,
          amount: "300000.00",
          programId: null,
          referenceType: "ZAKAT",
          referenceId: "zkt_1",
        },
      ],
      auditLogs: [] as Array<{
        actorId: string;
        actorType: AuditActorType;
        action: string;
      }>,
    };

    const deleteAvatar = vi.fn(async () => {});
    const repo: AnonymizeAccountRepository = {
      findUserAuth: async () => ({
        id: dbState.user.id,
        role: dbState.user.role,
        adminSubRole: dbState.user.adminSubRole,
        passwordHash: dbState.user.passwordHash,
        imagePublicId: dbState.user.imagePublicId,
        isActive: dbState.user.isActive,
      }),
      executeAnonymizationTx: async ({ userId }) => {
        const oldPublicId = dbState.user.imagePublicId;
        dbState.user.name = "Pengguna Terhapus";
        dbState.user.email = `deleted-${userId}@anonymized.local`;
        dbState.user.passwordHash = "";
        dbState.user.image = "";
        dbState.user.imagePublicId = "";
        dbState.user.isActive = false;
        dbState.user.tokenVersion += 1;

        dbState.profile.phone = "";
        dbState.profile.address = "";
        dbState.profile.bio = "";

        for (const d of dbState.donations) {
          if (d.userId === userId) {
            d.donorName = "Hamba Allah";
            d.donorEmail = "";
            d.donorPhone = "";
            d.isAnonymous = true;
          }
        }
        for (const p of dbState.prayers) {
          p.displayName = "Hamba Allah";
          p.isAnonymous = true;
        }
        for (const z of dbState.zakatTransactions) {
          if (z.userId === userId) {
            z.muzakkiName = "Hamba Allah";
            z.muzakkiEmail = "";
            z.muzakkiPhone = "";
            z.isAnonymous = true;
          }
        }
        dbState.auditLogs.push({
          actorId: userId,
          actorType: AuditActorType.USER,
          action: AUDIT_ACTIONS.USER_ACCOUNT_ANONYMIZED,
        });

        return { ok: true, imagePublicId: oldPublicId };
      },
    };

    const res = await anonymizeUserAccount(
      "usr_donor_1",
      { currentPassword: "Secret1234", confirmationText: "hapus akun saya" },
      "203.0.113.99",
      {
        repo,
        rateLimitStore: new MemoryRateLimitStore(),
        deleteAvatar,
      },
    );

    expect(res).toEqual({ ok: true });
    expect(dbState.user.name).toBe("Pengguna Terhapus");
    expect(dbState.user.email).toBe("deleted-usr_donor_1@anonymized.local");
    expect(dbState.user.isActive).toBe(false);
    expect(dbState.user.tokenVersion).toBe(2);
    expect(deleteAvatar).toHaveBeenCalledWith("avatars/budi");

    // Financial records & totals remain completely intact
    expect(dbState.donations).toHaveLength(1);
    expect(dbState.donations[0]!.amount).toBe("200000.00");
    expect(dbState.donations[0]!.donorName).toBe("Hamba Allah");
    expect(dbState.donations[0]!.isAnonymous).toBe(true);
    expect(dbState.zakatTransactions).toHaveLength(1);
    expect(dbState.zakatTransactions[0]!.amount).toBe("300000.00");
    expect(dbState.zakatTransactions[0]!.muzakkiName).toBe("Hamba Allah");
    expect(dbState.auditLogs[0]?.action).toBe(AUDIT_ACTIONS.USER_ACCOUNT_ANONYMIZED);

    // Verify all 11 financial invariants remain green
    const verifyClient = {
      program: { findMany: async () => dbState.programs },
      donation: { findMany: async () => dbState.donations },
      zakatTransaction: { findMany: async () => dbState.zakatTransactions },
      fidyahKafaratTransaction: { findMany: async () => [] },
      financialLedger: { findMany: async () => dbState.ledgers },
      withdrawal: { findMany: async () => [] },
      distribution: { findMany: async () => [] },
      distributionReport: { findMany: async () => [] },
      fundraiserAttribution: { findMany: async () => [] },
      donationPrayer: { findMany: async () => dbState.prayers },
      paymentWebhookEvent: { findMany: async () => [] },
    } as unknown as FinanceVerifyClient;
    const financeReport = await verifyFinancialInvariants(verifyClient);
    expect(financeReport.passed).toBe(true);
  });

  it("blocks anonymizing organizer account when APPROVED programs exist", async () => {
    const passwordHash = await hashPassword("Secret1234");
    prismaMock.$transaction.mockImplementationOnce(
      async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock),
    );
    prismaMock.user.findUnique
      .mockResolvedValueOnce({
        id: "usr_org_1",
        role: Role.ORGANIZER,
        adminSubRole: null,
        passwordHash,
        imagePublicId: null,
        isActive: true,
      })
      .mockResolvedValueOnce({
        id: "usr_org_1",
        role: Role.ORGANIZER,
        adminSubRole: null,
        imagePublicId: null,
        isActive: true,
        organizerProfile: { id: "org_1" },
      });
    prismaMock.program.count.mockResolvedValueOnce(1);
    prismaMock.withdrawal.count.mockResolvedValueOnce(0);

    const res = await anonymizeUserAccount(
      "usr_org_1",
      { currentPassword: "Secret1234", confirmationText: "hapus akun saya" },
      "203.0.113.100",
      { rateLimitStore: new MemoryRateLimitStore() },
    );
    expect(res).toMatchObject({ ok: false, statusCode: 409 });
    expect(prismaMock.program.count).toHaveBeenCalledWith({
      where: {
        organizerId: "org_1",
        status: {
          in: [
            ProgramStatus.ACTIVE,
            ProgramStatus.APPROVED,
            ProgramStatus.PENDING,
          ],
        },
      },
    });
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });
});
