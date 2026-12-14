import {
  AIKnowledgeCategory,
  AIKnowledgeStatus,
  DonationStatus,
  FundType,
  LedgerEntryType,
  PrayerStatus,
  ProgramCategoryType,
  ProgramStatus,
  Role,
  VerificationDocumentType,
  VerificationStatus,
  type PrismaClient,
} from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestPrismaClient, truncateAllTables } from "../../helpers/db";
import {
  createTestCategory,
  createTestOrganizer,
  createTestProgram,
  createTestUser,
  createTestZakatConfig,
} from "../../helpers/factories";
import { buildSignedMidtransPayload } from "../../helpers/webhook";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null) }));

import { POST as webhookPost } from "@/app/api/webhooks/midtrans/route";
import { handleAiChatRequest } from "@/features/ai-assistant/services/handle-chat-request";
import { authenticateCredentials, registerUser } from "@/features/auth/services/auth-service";
import { createDistribution } from "@/features/distributions/services/create-distribution";
import { createDistributionReport } from "@/features/distributions/services/create-report";
import { publishDistributionReport } from "@/features/distributions/services/publish-report";
import { createDonation } from "@/features/donations/services/create-donation";
import { getUserDonation } from "@/features/donations/services/get-user-donation";
import { createLedgerAdjustment } from "@/features/ledger/services/create-adjustment";
import { verifyFinancialInvariants } from "@/features/ledger/services/verify-invariants";
import { getOrganizerDocumentSignedUrl } from "@/features/organizers/services/organizer-profile";
import { createSnapForOrder } from "@/features/payments/services/create-snap";
import { processPaymentEvent } from "@/features/payments/services/process-payment-event";
import { reconcileTransaction } from "@/features/payments/services/reconcile";
import { moderatePrayer } from "@/features/prayers/services/moderate-prayer";
import { createOrganizerProgram } from "@/features/programs/services/create-program";
import { listPrograms } from "@/features/programs/services/list-programs";
import { approveProgram, rejectProgram } from "@/features/programs/services/review-program";
import { reopenRejectedProgram, submitProgramForReview } from "@/features/programs/services/submit-program";
import { markWithdrawalPaid } from "@/features/withdrawals/services/mark-paid";
import { requestWithdrawal } from "@/features/withdrawals/services/request-withdrawal";
import { approveWithdrawal } from "@/features/withdrawals/services/review-withdrawal";
import { createZakatTransaction } from "@/features/zakat/services/create-zakat-transaction";
import { saveAndActivateZakatConfig } from "@/features/zakat/services/save-config";
import { prisma as sharedPrisma } from "@/lib/db/prisma";
import { MockPaymentGateway } from "@/lib/midtrans/mock-gateway";
import { MemoryRateLimitStore } from "@/lib/utils/rate-limit";

let prisma: PrismaClient;

beforeAll(() => {
  prisma = createTestPrismaClient();
});

beforeEach(async () => {
  await truncateAllTables(prisma);
});

afterAll(async () => {
  await Promise.all([prisma.$disconnect(), sharedPrisma.$disconnect()]);
});

describe("DB Integration: seluruh alur backend lintas modul", () => {
  it("1. Auth: register, login, rate limit, dan penolakan role non-admin", async () => {
    const store = new MemoryRateLimitStore();
    const reg = await registerUser(
      {
        name: "Pengguna Baru",
        email: "baru@test.fundzakat.local",
        password: "Password123",
        confirmPassword: "Password123",
      },
      "198.51.100.1",
      { rateLimitStore: store },
    );
    expect(reg.ok).toBe(true);

    const loginOk = await authenticateCredentials(
      { email: "baru@test.fundzakat.local", password: "Password123" },
      "198.51.100.2",
      { rateLimitStore: store },
    );
    expect(loginOk.ok).toBe(true);

    // Rate limit login setelah beberapa percobaan gagal
    let limited = false;
    for (let i = 0; i < 12; i += 1) {
      const fail = await authenticateCredentials(
        { email: "baru@test.fundzakat.local", password: "Salah" },
        "198.51.100.99",
        { rateLimitStore: store },
      );
      if (!fail.ok && fail.reason === "RATE_LIMITED") {
        limited = true;
        break;
      }
    }
    expect(limited).toBe(true);

    const userActor = reg.ok ? { id: reg.user.id, role: Role.USER } : null;
    const forbidden = await approveProgram(userActor, "prog_nonexistent");
    expect(forbidden).toMatchObject({ ok: false, statusCode: 403 });
  });

  it("2. Program lifecycle: buat -> ajukan -> approve -> tampil publik; tolak -> revisi", async () => {
    const admin = await createTestUser(prisma, { role: Role.ADMIN });
    const orgUser = await createTestUser(prisma, { role: Role.ORGANIZER });
    const orgProfile = await createTestOrganizer(prisma, orgUser.id, VerificationStatus.APPROVED);
    const cat = await createTestCategory(prisma, ProgramCategoryType.SEDEKAH);

    // Minimal 1x1 PNG header bytes agar lolos validasi file gambar
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const created = await createOrganizerProgram(
      orgUser.id,
      {
        title: "Program Integrasi Sedekah Pangan",
        categoryId: cat.id,
        summary: "Ringkasan program sedekah pangan untuk pengujian database nyata.",
        description: `<p>${"Deskripsi program lengkap minimal seratus karakter untuk pengujian integrasi database PostgreSQL. ".repeat(2)}</p>`,
        targetAmount: 20_000_000,
        startDate: "2026-12-01",
      },
      { type: "image/png", size: pngBytes.length, bytes: pngBytes },
      {},
      {
        isStorageConfigured: () => true,
        uploadCover: async () => ({
          secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/cover.png",
          publicId: "cover_1",
        }),
      },
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const beforeSubmit = await listPrograms({});
    expect(beforeSubmit.total).toBe(0);

    const submitted = await submitProgramForReview(
      { id: orgProfile.id, userId: orgUser.id },
      created.programId,
    );
    expect(submitted.ok).toBe(true);

    const rejected = await rejectProgram(
      { id: admin.id, role: Role.ADMIN },
      created.programId,
      "Mohon lengkapi rincian anggaran terlebih dahulu.",
    );
    expect(rejected.ok).toBe(true);

    const reopened = await reopenRejectedProgram(
      { id: orgProfile.id, userId: orgUser.id },
      created.programId,
    );
    expect(reopened.ok).toBe(true);

    await submitProgramForReview({ id: orgProfile.id, userId: orgUser.id }, created.programId);
    const approved = await approveProgram(
      { id: admin.id, role: Role.ADMIN },
      created.programId,
      { activateImmediately: true },
    );
    expect(approved.ok).toBe(true);

    const publicList = await listPrograms({});
    expect(publicList.total).toBe(1);
    expect(publicList.items[0]?.id).toBe(created.programId);
  });

  it("3-8 & 10 & 12. Donasi, webhook edge cases, zakat, pencairan/race, penyaluran, doa, adjustment, dan verifyFinancialInvariants", async () => {
    const admin1 = await createTestUser(prisma, { role: Role.ADMIN });
    const admin2 = await createTestUser(prisma, { role: Role.ADMIN });
    const donor = await createTestUser(prisma, { role: Role.USER });
    const fundraiserUser = await createTestUser(prisma, { role: Role.FUNDRAISER });
    const orgUser = await createTestUser(prisma, { role: Role.ORGANIZER });
    const org = await createTestOrganizer(prisma, orgUser.id, VerificationStatus.APPROVED);
    const cat = await createTestCategory(prisma, ProgramCategoryType.SEDEKAH);
    const program = await createTestProgram(prisma, {
      categoryId: cat.id,
      organizerId: org.id,
      status: ProgramStatus.ACTIVE,
    });

    const frProfile = await prisma.fundraiserProfile.create({
      data: { userId: fundraiserUser.id, displayName: "FR Uji", referralCode: "FRUJI01" },
    });
    await prisma.fundraiserReferral.create({
      data: { fundraiserId: frProfile.id, programId: program.id, code: "FRUJI01-P1" },
    });

    // Guest & user donation
    const store = new MemoryRateLimitStore();
    const guestDon = await createDonation(
      {
        programId: program.id,
        amount: 300_000,
        donorName: "Tamu Integrasi",
        donorEmail: "tamu@test.fundzakat.local",
        isAnonymous: false,
        message: "Semoga berkah dan amanah untuk semua penerima.",
      },
      { clientIp: "198.51.100.10", referralCode: "FRUJI01-P1" },
      { rateLimitStore: store },
    );
    const userDon = await createDonation(
      {
        programId: program.id,
        amount: 200_000,
        donorName: "User Integrasi",
        donorEmail: donor.email,
        isAnonymous: false,
        message: "Doa donasi pending.",
      },
      { clientIp: "198.51.100.11", sessionUserId: donor.id },
      { rateLimitStore: store },
    );
    expect(guestDon.ok && userDon.ok).toBe(true);
    if (!guestDon.ok || !userDon.ok) return;

    // Mock Snap
    const snap = await createSnapForOrder(
      { donationId: guestDon.donationId },
      { gateway: new MockPaymentGateway() },
    );
    expect(snap.ok).toBe(true);

    // Webhook invalid signature -> 401
    const badSigRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: guestDon.orderId,
          status_code: "200",
          gross_amount: "300000.00",
          transaction_status: "settlement",
          signature_key: "invalid",
        }),
      }),
    );
    expect(badSigRes.status).toBe(401);

    // Webhook nominal berbeda -> ANOMALY
    const anomalyPayload = buildSignedMidtransPayload({
      orderId: guestDon.orderId,
      grossAmount: "100000.00",
      serverKey: process.env.MIDTRANS_SERVER_KEY!,
      transactionId: "tx-anomaly-1",
    });
    const anomalyRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(anomalyPayload),
      }),
    );
    expect(await anomalyRes.json()).toMatchObject({ outcome: "ANOMALY" });

    // Webhook PAID sah
    const paidPayload = buildSignedMidtransPayload({
      orderId: guestDon.orderId,
      grossAmount: "300000.00",
      serverKey: process.env.MIDTRANS_SERVER_KEY!,
      transactionId: "tx-paid-1",
    });
    const paidRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(paidPayload),
      }),
    );
    expect(await paidRes.json()).toMatchObject({ outcome: "PROCESSED" });

    // Webhook ganda tidak menggandakan
    const dupRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(paidPayload),
      }),
    );
    expect(await dupRes.json()).toMatchObject({ outcome: "DUPLICATE" });

    // Urutan event terbalik (PENDING setelah PAID) -> IGNORED
    const reverseRes = await processPaymentEvent({
      source: "WEBHOOK",
      orderId: guestDon.orderId,
      transactionStatus: "pending",
      statusCode: "201",
      grossAmount: "300000.00",
      transactionId: "tx-reverse-1",
      rawPayload: {},
    });
    expect(reverseRes.outcome).toBe("IGNORED");

    const updatedProg = await prisma.program.findUnique({ where: { id: program.id } });
    expect(Number(updatedProg?.collectedAmount.toString())).toBe(300_000);
    expect(updatedProg?.donorCount).toBe(1);

    // Moderasi doa: tolak APPROVED untuk PENDING, izinkan untuk PAID
    const pendingPrayer = await prisma.donationPrayer.findUnique({
      where: { donationId: userDon.donationId },
    });
    const paidPrayer = await prisma.donationPrayer.findUnique({
      where: { donationId: guestDon.donationId },
    });
    const modPendingFail = await moderatePrayer(
      { id: admin1.id, role: Role.ADMIN },
      { prayerId: pendingPrayer!.id, nextStatus: PrayerStatus.APPROVED },
    );
    expect(modPendingFail).toMatchObject({ ok: false, statusCode: 409 });

    const modPaidOk = await moderatePrayer(
      { id: admin1.id, role: Role.ADMIN },
      { prayerId: paidPrayer!.id, nextStatus: PrayerStatus.APPROVED },
    );
    expect(modPaidOk.ok).toBe(true);

    // Zakat terpisah
    await createTestZakatConfig(prisma, admin1.id);
    const zakat = await createZakatTransaction(
      {
        calculation: { zakatType: "FITRAH", personCount: 2, paymentMode: "MONEY" },
        muzakkiName: "Muzakki Uji",
        muzakkiEmail: "muzakki@test.fundzakat.local",
        isAnonymous: false,
      },
      { clientIp: "198.51.100.12" },
      { rateLimitStore: store },
    );
    expect(zakat.ok).toBe(true);
    if (zakat.ok) {
      await processPaymentEvent({
        source: "RECONCILE",
        orderId: zakat.orderId,
        transactionStatus: "settlement",
        statusCode: "200",
        grossAmount: zakat.amount,
        rawPayload: {},
      });
    }

    // Pencairan: balapan dua pengajuan sekaligus (saldo 300rb, masing-masing minta 200rb)
    const wdPayload = {
      programId: program.id,
      amount: "200000",
      purpose: "Penyaluran paket pangan untuk keluarga sasaran.",
      bankName: "Bank Demo Syariah",
      accountNumber: "0000123456",
      accountHolder: "Organizer Uji",
    };
    const [wd1, wd2] = await Promise.all([
      requestWithdrawal({ id: orgUser.id, role: Role.ORGANIZER }, wdPayload),
      requestWithdrawal({ id: orgUser.id, role: Role.ORGANIZER }, wdPayload),
    ]);
    expect([wd1.ok, wd2.ok].filter(Boolean)).toHaveLength(1);
    const wonWd = wd1.ok ? wd1 : wd2;
    if (!wonWd.ok) return;

    await approveWithdrawal({ id: admin1.id, role: Role.ADMIN }, wonWd.withdrawalId);
    const paidWd = await markWithdrawalPaid(
      { id: admin2.id, role: Role.ADMIN },
      {
        withdrawalId: wonWd.withdrawalId,
        transferReference: "TRF-INT-01",
        paidAt: new Date("2026-12-10T00:00:00Z"),
      },
    );
    expect(paidWd.ok).toBe(true);

    // Penyaluran <= pencairan PAID
    const overDist = await createDistribution(
      { id: admin1.id, role: Role.ADMIN },
      {
        programId: program.id,
        withdrawalId: wonWd.withdrawalId,
        amount: "250000",
        distributedAt: new Date("2026-12-11T00:00:00Z"),
        recipientDescription: "Penerima manfaat uji integrasi.",
        description: "Melebihi pencairan PAID yang hanya 200rb.",
        fundType: FundType.DONATION,
      },
    );
    expect(overDist).toMatchObject({ ok: false, statusCode: 409 });

    const okDist = await createDistribution(
      { id: admin1.id, role: Role.ADMIN },
      {
        programId: program.id,
        withdrawalId: wonWd.withdrawalId,
        amount: "150000",
        distributedAt: new Date("2026-12-11T00:00:00Z"),
        recipientDescription: "20 keluarga penerima manfaat uji integrasi.",
        description: "Penyaluran paket pangan sesuai pencairan PAID.",
        fundType: FundType.DONATION,
      },
    );
    expect(okDist.ok).toBe(true);
    if (!okDist.ok) return;

    const rep = await createDistributionReport(
      { id: admin1.id, role: Role.ADMIN },
      {
        programId: program.id,
        title: "Laporan Penyaluran Uji Integrasi",
        summary: "Ringkasan penyaluran dana untuk pengujian database nyata.",
        periodStart: new Date("2026-12-01T00:00:00Z"),
        periodEnd: new Date("2026-12-12T00:00:00Z"),
        distributionIds: [okDist.distributionId],
      },
    );
    expect(rep.ok).toBe(true);
    if (rep.ok) {
      const pub = await publishDistributionReport(
        { id: admin1.id, role: Role.ADMIN },
        rep.reportId,
      );
      expect(pub.ok).toBe(true);
    }

    // Reconcile & Adjustment
    const recon = await reconcileTransaction(guestDon.orderId, "198.51.100.1", {
      gateway: new MockPaymentGateway(),
    });
    expect(recon.ok).toBe(true);

    const adj = await createLedgerAdjustment(
      { id: admin1.id, role: Role.ADMIN },
      {
        entryType: LedgerEntryType.ADJUSTMENT,
        fundType: FundType.DONATION,
        amount: "10000",
        referenceType: "DONATION",
        referenceId: guestDon.donationId,
        reason: "Penyesuaian pembulatan uji integrasi.",
      },
    );
    expect(adj.ok).toBe(true);

    // 12. verifyFinancialInvariants lulus setelah seluruh skenario
    const report = await verifyFinancialInvariants(prisma);
    expect(report.checks.filter((c) => !c.passed)).toEqual([]);
    expect(report.passed).toBe(true);
  });

  it("9 & 11. IDOR ditolak (403/404) & AI chat dengan provider tiruan + rate limit", async () => {
    const owner = await createTestUser(prisma, { role: Role.ORGANIZER });
    const otherUser = await createTestUser(prisma, { role: Role.USER });
    const org = await createTestOrganizer(prisma, owner.id, VerificationStatus.APPROVED);
    const doc = await prisma.verificationDocument.create({
      data: {
        organizerId: org.id,
        docType: VerificationDocumentType.ID_CARD,
        storageKey: "private/doc_1",
        mimeType: "image/png",
        sizeBytes: 1234,
      },
    });

    const docAccess = await getOrganizerDocumentSignedUrl(
      { id: otherUser.id, role: Role.USER },
      doc.id,
    );
    expect(docAccess).toMatchObject({ ok: false, statusCode: 403 });

    const cat = await createTestCategory(prisma, ProgramCategoryType.SEDEKAH);
    const prog = await createTestProgram(prisma, {
      categoryId: cat.id,
      organizerId: org.id,
      status: ProgramStatus.ACTIVE,
    });
    const don = await prisma.donation.create({
      data: {
        orderId: "DON-20261212-IDORTEST01",
        programId: prog.id,
        userId: owner.id,
        donorName: "Pemilik",
        amount: "50000.00",
        status: DonationStatus.PENDING,
      },
    });
    const ownDonRead = await getUserDonation(otherUser.id, don.id);
    expect(ownDonRead).toBeNull();

    // AI chat endpoint + KB
    await prisma.aIKnowledgeBase.create({
      data: {
        title: "Cara Donasi Tanpa Login",
        content: "Pilih program lalu klik Donasi Sekarang tanpa wajib login.",
        category: AIKnowledgeCategory.DONASI,
        status: AIKnowledgeStatus.PUBLISHED,
      },
    });

    const aiRes = await handleAiChatRequest(
      new Request("http://localhost:3000/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.50" },
        body: JSON.stringify({ message: "Bagaimana cara donasi tanpa login?" }),
      }),
      {
        getCurrentUser: async () => null,
        answerQuestion: async () => ({
          status: "ANSWERED",
          answer: "Pilih program lalu klik Donasi Sekarang tanpa wajib login.",
          sources: [{ id: "kb1", title: "Cara Donasi Tanpa Login", sourceReference: null }],
        }),
      },
    );
    expect(aiRes.status).toBe(200);
  });

  it("13. Program kategori ZAKAT bisa dicairkan, rollback refund zakat negatif, dan aktivasi nisab serentak", async () => {
    const admin1 = await createTestUser(prisma, { role: Role.ADMIN });
    const admin2 = await createTestUser(prisma, { role: Role.ADMIN });
    const orgUser = await createTestUser(prisma, { role: Role.ORGANIZER });
    const org = await createTestOrganizer(prisma, orgUser.id, VerificationStatus.APPROVED);
    const zakatCat = await createTestCategory(prisma, ProgramCategoryType.ZAKAT);
    const zakatProg = await createTestProgram(prisma, {
      categoryId: zakatCat.id,
      organizerId: org.id,
      status: ProgramStatus.ACTIVE,
    });

    const store = new MemoryRateLimitStore();
    const donRes = await createDonation(
      {
        programId: zakatProg.id,
        amount: 300_000,
        donorName: "Muzakki Program",
        donorEmail: "mprog@test.fundzakat.local",
        isAnonymous: false,
      },
      { clientIp: "198.51.100.60" },
      { rateLimitStore: store },
    );
    expect(donRes.ok).toBe(true);
    if (!donRes.ok) return;

    await processPaymentEvent({
      source: "RECONCILE",
      orderId: donRes.orderId,
      transactionStatus: "settlement",
      statusCode: "200",
      grossAmount: "300000.00",
      rawPayload: {},
    });

    const wdReq = await requestWithdrawal(
      { id: orgUser.id, role: Role.ORGANIZER },
      {
        programId: zakatProg.id,
        amount: "200000",
        purpose: "Penyaluran program zakat kepada mustahik.",
        bankName: "Bank Demo Syariah",
        accountNumber: "0000123456",
        accountHolder: "Organizer Zakat",
      },
    );
    expect(wdReq.ok).toBe(true);
    if (!wdReq.ok) return;

    await approveWithdrawal({ id: admin1.id, role: Role.ADMIN }, wdReq.withdrawalId);
    const wdPaid = await markWithdrawalPaid(
      { id: admin2.id, role: Role.ADMIN },
      {
        withdrawalId: wdReq.withdrawalId,
        transferReference: "TRF-ZKT-PROG-1",
        paidAt: new Date("2026-12-14T00:00:00Z"),
      },
    );
    expect(wdPaid.ok).toBe(true);

    // Transaksi zakat umum + penolakan refund yang membuat saldo negatif harus rollback
    await createTestZakatConfig(prisma, admin1.id);
    const zktRes = await createZakatTransaction(
      {
        calculation: { zakatType: "FITRAH", personCount: 2, paymentMode: "MONEY" },
        muzakkiName: "Muzakki Rollback",
        muzakkiEmail: "rollback@test.fundzakat.local",
        isAnonymous: false,
      },
      { clientIp: "198.51.100.61" },
      { rateLimitStore: store },
    );
    expect(zktRes.ok).toBe(true);
    if (!zktRes.ok) return;

    await processPaymentEvent({
      source: "RECONCILE",
      orderId: zktRes.orderId,
      transactionStatus: "settlement",
      statusCode: "200",
      grossAmount: zktRes.amount,
      rawPayload: {},
    });

    // Kurangi saldo zakat umum agar refund berikutnya menjadi negatif tanpa konfirmasi
    await createLedgerAdjustment(
      { id: admin1.id, role: Role.ADMIN },
      {
        entryType: LedgerEntryType.ADJUSTMENT,
        fundType: FundType.ZAKAT,
        amount: "-50000",
        referenceType: "ZAKAT",
        referenceId: zktRes.zakatTransactionId,
        reason: "Koreksi uji sebelum penolakan refund.",
      },
    );

    const rejectedRefund = await createLedgerAdjustment(
      { id: admin1.id, role: Role.ADMIN },
      {
        entryType: LedgerEntryType.REFUND_OUT,
        fundType: FundType.ZAKAT,
        amount: zktRes.amount,
        referenceType: "ZAKAT",
        referenceId: zktRes.zakatTransactionId,
        reason: "Refund ditolak karena saldo negatif.",
        confirmNegativeBalance: false,
      },
    );
    expect(rejectedRefund).toMatchObject({ ok: false, statusCode: 409 });

    const zktAfter = await prisma.zakatTransaction.findUnique({
      where: { id: zktRes.zakatTransactionId },
      select: { status: true },
    });
    expect(zktAfter?.status).toBe(DonationStatus.PAID);

    // Dua aktivasi konfigurasi nisab serentak hanya menyisakan tepat 1 konfigurasi aktif
    const cfgPayload = {
      effectiveFrom: "2026-12-14",
      goldPricePerGram: 1500000,
      nisabGoldGrams: 85,
      nisabIncomeMonthly: 10625000,
      nisabMaal: 127500000,
      rateIncome: 0.025,
      rateMaal: 0.025,
      fitrahAmountPerPerson: 50000,
      fitrahRiceKgPerPerson: 2.5,
      hijriYear: 1447,
      sourceNote: "SK Uji Konkurensi 1447 H",
    };
    const [cfg1, cfg2] = await Promise.all([
      saveAndActivateZakatConfig(cfgPayload, { actor: { id: admin1.id, role: Role.ADMIN } }),
      saveAndActivateZakatConfig(cfgPayload, { actor: { id: admin2.id, role: Role.ADMIN } }),
    ]);
    expect(cfg1.ok && cfg2.ok).toBe(true);
    const activeCount = await prisma.zakatCalculationConfig.count({
      where: { isActive: true },
    });
    expect(activeCount).toBe(1);

    const report = await verifyFinancialInvariants(prisma);
    expect(report.checks.filter((c) => !c.passed)).toEqual([]);
    expect(report.passed).toBe(true);
  });
});
