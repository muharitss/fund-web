import {
  DonationStatus,
  FundType,
  LedgerEntryType,
  ProgramCategoryType,
  ProgramStatus,
  Role,
  VerificationStatus,
  WebhookEventResult,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  processPaymentEvent,
  type PaymentEventRepository,
} from "@/features/payments/services/process-payment-event";
import {
  createOrganizerProgram,
  type CreateProgramRepository,
} from "@/features/programs/services/create-program";
import {
  submitProgramForReview,
  type SubmitProgramRepository,
} from "@/features/programs/services/submit-program";
import {
  updateOrganizerProgram,
  type UpdateProgramRepository,
} from "@/features/programs/services/update-program";

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

describe("create, edit, submit organizer program & ZAKAT ledger separation", () => {
  const validBody = {
    title: "Renovasi Madrasah Al-Ikhlas Pelosok",
    categoryId: "cat_sedekah",
    summary: "Bantu renovasi atap dan ruang belajar santri di pelosok.",
    description:
      '<p>Program ini bertujuan merenovasi tiga ruang kelas madrasah yang rusak berat agar anak-anak dapat belajar dengan aman dan nyaman.</p><script>alert(1)</script>',
    targetAmount: "25000000",
    startDate: "2026-12-12",
    endDate: "2027-02-12",
  };

  it("rejects unverified organizer and creates sanitized DRAFT then submits PENDING for verified organizer", async () => {
    let isApproved = false;
    let storedProgram: {
      id: string;
      organizerId: string;
      slug: string;
      status: ProgramStatus;
      description: string;
      coverImageUrl: string;
      targetAmount: number;
    } | null = null;

    const createRepo: CreateProgramRepository = {
      findVerifiedOrganizerByUserId: async () => ({
        id: "org_1",
        userRole: isApproved ? Role.ORGANIZER : Role.USER,
        verificationStatus: isApproved
          ? VerificationStatus.APPROVED
          : VerificationStatus.SUBMITTED,
      }),
      categoryExists: async (id) => id === "cat_sedekah",
      slugExists: async () => false,
      createDraftProgram: async (input) => {
        storedProgram = {
          id: "prog_1",
          organizerId: input.organizerId,
          slug: input.slug,
          status: ProgramStatus.DRAFT,
          description: input.description,
          coverImageUrl: input.coverImageUrl,
          targetAmount: input.targetAmount,
        };
        return { id: "prog_1", slug: input.slug };
      },
    };

    const blocked = await createOrganizerProgram(
      "user_1",
      validBody,
      null,
      {},
      { repo: createRepo },
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.statusCode).toBe(403);

    isApproved = true;
    const created = await createOrganizerProgram(
      "user_1",
      validBody,
      null,
      {},
      { repo: createRepo },
    );
    expect(created.ok).toBe(true);
    expect(storedProgram).not.toBeNull();
    expect(storedProgram!.description).not.toContain("<script>");

    const submitRepo: SubmitProgramRepository = {
      findById: async () =>
        storedProgram
          ? {
              id: storedProgram.id,
              organizerId: storedProgram.organizerId,
              status: storedProgram.status,
              coverImageUrl: storedProgram.coverImageUrl,
              description: storedProgram.description,
              targetAmount: { toString: () => String(storedProgram!.targetAmount) },
            }
          : null,
      transitionStatus: async (input) => {
        if (storedProgram) storedProgram.status = input.toStatus;
      },
    };

    // Tanpa coverImageUrl, pengajuan harus gagal.
    const missingCover = await submitProgramForReview(
      { id: "org_1", userId: "user_1" },
      "prog_1",
      {},
      { repo: submitRepo },
    );
    expect(missingCover.ok).toBe(false);
    if (!missingCover.ok) expect(missingCover.statusCode).toBe(400);

    storedProgram!.coverImageUrl = "https://res.cloudinary.com/demo/image/upload/cover.jpg";
    const submitted = await submitProgramForReview(
      { id: "org_1", userId: "user_1" },
      "prog_1",
      {},
      { repo: submitRepo },
    );
    expect(submitted.ok).toBe(true);
    expect(storedProgram!.status).toBe(ProgramStatus.PENDING);

    // Edit pada program milik organizer lain ditolak (403), dan program PENDING ditolak (409).
    const updateRepo: UpdateProgramRepository = {
      findProgramById: async () => ({
        id: "prog_1",
        organizerId: "org_1",
        slug: "renovasi-madrasah",
        status: storedProgram!.status,
        publishedAt: null,
        coverImageUrl: storedProgram!.coverImageUrl,
        coverImagePublicId: null,
      }),
      categoryExists: async () => true,
      updateProgramInTx: async () => {},
    };

    const idorEdit = await updateOrganizerProgram(
      { id: "org_other", userId: "user_2" },
      "prog_1",
      validBody,
      null,
      {},
      { repo: updateRepo },
    );
    expect(idorEdit.ok).toBe(false);
    if (!idorEdit.ok) expect(idorEdit.statusCode).toBe(403);

    const lockedEdit = await updateOrganizerProgram(
      { id: "org_1", userId: "user_1" },
      "prog_1",
      validBody,
      null,
      {},
      { repo: updateRepo },
    );
    expect(lockedEdit.ok).toBe(false);
    if (!lockedEdit.ok) expect(lockedEdit.statusCode).toBe(409);
  });

  it("passes ZAKAT category type to payment transition for separate ZAKAT ledger recording", async () => {
    let recordedCategoryType: ProgramCategoryType | undefined;
    const repo: PaymentEventRepository = {
      findEventByDedupeKey: async () => null,
      recordWebhookEvent: async () => {},
      findOrder: async () => ({
        entityType: "DONATION",
        entityId: "don_z1",
        orderId: "DON-Z1",
        programId: "prog_zakat",
        programCategoryType: ProgramCategoryType.ZAKAT,
        amount: { toString: () => "100000.00" },
        status: DonationStatus.PENDING,
        paidAt: null,
        payment: { id: "pay_1", currency: "IDR", status: DonationStatus.PENDING },
      }),
      recordAnomalyAudit: async () => {},
      applyTransition: async (input) => {
        recordedCategoryType = input.programCategoryType;
        return { applied: true };
      },
    };

    const res = await processPaymentEvent(
      {
        source: "WEBHOOK",
        orderId: "DON-Z1",
        transactionStatus: "settlement",
        statusCode: "200",
        grossAmount: "100000.00",
        currency: "IDR",
        transactionId: "tx_z1",
        rawPayload: { result: WebhookEventResult.PROCESSED },
      },
      { repo },
    );

    expect(res.outcome).toBe("PROCESSED");
    expect(recordedCategoryType).toBe(ProgramCategoryType.ZAKAT);
    expect(FundType.ZAKAT).toBe("ZAKAT");
    expect(LedgerEntryType.ZAKAT_IN).toBe("ZAKAT_IN");
  });

  it("allows verified ADMIN organizer to create draft program and blocks unverified ADMIN", async () => {
    const makeRepo = (
      verificationStatus: VerificationStatus,
    ): CreateProgramRepository => ({
      findVerifiedOrganizerByUserId: async () => ({
        id: "org_admin_1",
        userRole: Role.ADMIN,
        verificationStatus,
      }),
      categoryExists: async () => true,
      slugExists: async () => false,
      createDraftProgram: async (input) => ({ id: "prog_admin", slug: input.slug }),
    });

    const unverifiedAdmin = await createOrganizerProgram(
      "admin_1",
      validBody,
      null,
      {},
      { repo: makeRepo(VerificationStatus.SUBMITTED) },
    );
    expect(unverifiedAdmin).toMatchObject({ ok: false, statusCode: 403 });

    const verifiedAdmin = await createOrganizerProgram(
      "admin_1",
      validBody,
      null,
      {},
      { repo: makeRepo(VerificationStatus.APPROVED) },
    );
    expect(verifiedAdmin.ok).toBe(true);
  });
});
