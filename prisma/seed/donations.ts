import {
  AuditActorType,
  DonationStatus,
  FundType,
  LedgerEntryType,
  PaymentProvider,
  ProgramCategoryType,
  type PrismaClient,
} from "@prisma/client";
import type { SeededReferralRef } from "./fundraisers";
import { createSeededRng, daysAgo } from "./helpers";
import type { SeededProgramRef } from "./programs";
import type { SeededUsersResult } from "./users";

export interface DemoDonationSpec {
  orderId: string;
  programKey: string;
  donorUserKey: string | null;
  donorName: string;
  donorEmail: string | null;
  donorPhone: string | null;
  onBehalfOf: string | null;
  amount: string;
  isAnonymous: boolean;
  message: string | null;
  status: DonationStatus;
  createdDaysAgo: number;
  paidDaysAgo: number | null;
  referralKey: string | null;
}

const DONOR_USER_KEYS = [
  "donatur1",
  "donatur2",
  "donatur3",
  "donatur4",
  "donatur5",
] as const;

const GUEST_NAMES = [
  "Hamba Allah (Demo)",
  "Fulanah Demo",
  "Keluarga Contoh",
  "Sahabat Kebaikan Demo",
  "Donatur Tamu 1",
  "Donatur Tamu 2",
  "Donatur Tamu 3",
  "Donatur Tamu 4",
];

const SAMPLE_AMOUNTS = [
  "10000.00",
  "25000.00",
  "50000.00",
  "100000.00",
  "250000.00",
  "500000.00",
  "1000000.00",
  "2500000.00",
  "5000000.00",
];

const SAMPLE_MESSAGES = [
  "Semoga bermanfaat bagi para penerima manfaat dan dimudahkan segala urusannya.",
  "Titip doa untuk kesehatan keluarga dan kelancaran rezeki yang halal.",
  "Semoga program berjalan lancar, amanah, dan membawa keberkahan.",
  "Niat sedekah untuk orang tua, semoga Allah balas dengan kebaikan berlipat.",
  "Semoga menjadi amal kebaikan yang terus mengalir manfaatnya.",
  "Dukungan kecil untuk program baik ini, tetap semangat para relawan.",
  "Semoga saudara kita yang membutuhkan selalu diberi ketabahan dan kecukupan.",
  "Mohon doakan kelancaran usaha dan ketenangan hati keluarga kami.",
];

export function buildDemoDonations(
  users: SeededUsersResult,
  referrals: Record<string, SeededReferralRef>,
): DemoDonationSpec[] {
  const rng = createSeededRng(20260903);
  const specs: DemoDonationSpec[] = [];

  // 18 donasi PAID awal untuk memastikan saldo cukup bagi pencairan/penyaluran & variasi program.
  const basePaidPlan: Array<{
    programKey: string;
    amount: string;
    referralKey: string | null;
    daysAgo: number;
    donorUserKey: string | null;
    isAnonymous: boolean;
    message: string | null;
  }> = [
    { programKey: "alquran_1", amount: "5000000.00", referralKey: "ref_1", daysAgo: 70, donorUserKey: "donatur1", isAnonymous: false, message: SAMPLE_MESSAGES[0]! },
    { programKey: "alquran_1", amount: "3500000.00", referralKey: "ref_6", daysAgo: 62, donorUserKey: "donatur2", isAnonymous: true, message: SAMPLE_MESSAGES[1]! },
    { programKey: "alquran_1", amount: "2500000.00", referralKey: null, daysAgo: 48, donorUserKey: null, isAnonymous: false, message: SAMPLE_MESSAGES[2]! },
    { programKey: "alquran_2", amount: "1500000.00", referralKey: null, daysAgo: 40, donorUserKey: "donatur3", isAnonymous: false, message: SAMPLE_MESSAGES[3]! },
    { programKey: "alquran_3", amount: "5000000.00", referralKey: null, daysAgo: 80, donorUserKey: "donatur1", isAnonymous: false, message: SAMPLE_MESSAGES[4]! },
    { programKey: "sedekah_1", amount: "5000000.00", referralKey: "ref_2", daysAgo: 72, donorUserKey: "donatur2", isAnonymous: false, message: SAMPLE_MESSAGES[5]! },
    { programKey: "sedekah_1", amount: "4000000.00", referralKey: "ref_3", daysAgo: 55, donorUserKey: "donatur4", isAnonymous: true, message: SAMPLE_MESSAGES[6]! },
    { programKey: "sedekah_1", amount: "2500000.00", referralKey: null, daysAgo: 35, donorUserKey: null, isAnonymous: false, message: SAMPLE_MESSAGES[7]! },
    { programKey: "sedekah_2", amount: "1250000.00", referralKey: null, daysAgo: 28, donorUserKey: "donatur5", isAnonymous: false, message: SAMPLE_MESSAGES[0]! },
    { programKey: "sedekah_3", amount: "750000.00", referralKey: null, daysAgo: 18, donorUserKey: null, isAnonymous: true, message: SAMPLE_MESSAGES[1]! },
    { programKey: "wakaf_1", amount: "5000000.00", referralKey: "ref_4", daysAgo: 78, donorUserKey: "donatur1", isAnonymous: false, message: SAMPLE_MESSAGES[2]! },
    { programKey: "wakaf_1", amount: "5000000.00", referralKey: "ref_5", daysAgo: 64, donorUserKey: "donatur3", isAnonymous: false, message: SAMPLE_MESSAGES[3]! },
    { programKey: "wakaf_1", amount: "3000000.00", referralKey: null, daysAgo: 42, donorUserKey: null, isAnonymous: true, message: SAMPLE_MESSAGES[4]! },
    { programKey: "wakaf_2", amount: "4500000.00", referralKey: null, daysAgo: 32, donorUserKey: "donatur2", isAnonymous: false, message: SAMPLE_MESSAGES[5]! },
    { programKey: "wakaf_3", amount: "5000000.00", referralKey: null, daysAgo: 84, donorUserKey: "donatur4", isAnonymous: false, message: SAMPLE_MESSAGES[6]! },
    { programKey: "wakaf_3", amount: "3000000.00", referralKey: null, daysAgo: 76, donorUserKey: null, isAnonymous: false, message: SAMPLE_MESSAGES[7]! },
    { programKey: "zakat_1", amount: "2000000.00", referralKey: null, daysAgo: 50, donorUserKey: "donatur1", isAnonymous: false, message: SAMPLE_MESSAGES[0]! },
    { programKey: "zakat_2", amount: "1500000.00", referralKey: null, daysAgo: 22, donorUserKey: "donatur3", isAnonymous: true, message: null },
  ];

  const publicProgramKeys = [
    "alquran_1",
    "alquran_2",
    "sedekah_1",
    "sedekah_2",
    "sedekah_3",
    "wakaf_1",
    "wakaf_2",
    "zakat_1",
    "zakat_2",
    "zakat_3",
  ];

  const remainingStatuses: DonationStatus[] = [
    ...Array<DonationStatus>(10).fill(DonationStatus.PAID),
    ...Array<DonationStatus>(4).fill(DonationStatus.PENDING),
    ...Array<DonationStatus>(3).fill(DonationStatus.FAILED),
    ...Array<DonationStatus>(3).fill(DonationStatus.EXPIRED),
    ...Array<DonationStatus>(3).fill(DonationStatus.CANCELLED),
    ...Array<DonationStatus>(3).fill(DonationStatus.REFUNDED),
  ];

  let idx = 1;
  for (const item of basePaidPlan) {
    const user = item.donorUserKey ? users.usersByKey[item.donorUserKey] : null;
    const ref = item.referralKey ? referrals[item.referralKey] : null;
    const safeRefKey =
      ref && user && ref.fundraiserUserId === user.id ? null : item.referralKey;

    specs.push({
      orderId: `DEMO-20260101-DON${String(idx).padStart(3, "0")}`,
      programKey: item.programKey,
      donorUserKey: item.donorUserKey,
      donorName: user ? user.name : GUEST_NAMES[idx % GUEST_NAMES.length]!,
      donorEmail: user ? user.email : `tamu${idx}@demo.fundzakat.test`,
      donorPhone: `081200100${String(idx).padStart(3, "0")}`,
      onBehalfOf: idx % 7 === 0 ? "Almarhum Keluarga Contoh" : null,
      amount: item.amount,
      isAnonymous: item.isAnonymous,
      message: item.message,
      status: DonationStatus.PAID,
      createdDaysAgo: item.daysAgo,
      paidDaysAgo: Math.max(0, item.daysAgo - 1),
      referralKey: safeRefKey,
    });
    idx += 1;
  }

  for (const status of remainingStatuses) {
    const isGuest = rng() < 0.45;
    const donorUserKey = isGuest
      ? null
      : DONOR_USER_KEYS[Math.floor(rng() * DONOR_USER_KEYS.length)]!;
    const user = donorUserKey ? users.usersByKey[donorUserKey] : null;
    const programKey =
      publicProgramKeys[Math.floor(rng() * publicProgramKeys.length)]!;
    const amount = SAMPLE_AMOUNTS[Math.floor(rng() * SAMPLE_AMOUNTS.length)]!;
    const createdDaysAgo = Math.floor(rng() * 85) + 1;
    const paidDaysAgo =
      status === DonationStatus.PAID || status === DonationStatus.REFUNDED
        ? Math.max(0, createdDaysAgo - 1)
        : null;
    const hasMessage = idx <= 30 || rng() < 0.6;

    specs.push({
      orderId: `DEMO-20260101-DON${String(idx).padStart(3, "0")}`,
      programKey,
      donorUserKey,
      donorName: user ? user.name : GUEST_NAMES[idx % GUEST_NAMES.length]!,
      donorEmail: user ? user.email : `tamu${idx}@demo.fundzakat.test`,
      donorPhone: `081200100${String(idx).padStart(3, "0")}`,
      onBehalfOf: idx % 9 === 0 ? "Orang Tua Tercinta (Demo)" : null,
      amount,
      isAnonymous: rng() < 0.35,
      message: hasMessage
        ? SAMPLE_MESSAGES[idx % SAMPLE_MESSAGES.length]!
        : null,
      status,
      createdDaysAgo,
      paidDaysAgo,
      referralKey: null,
    });
    idx += 1;
  }

  return specs;
}

export interface SeededDonationRef {
  id: string;
  orderId: string;
  programId: string;
  programKey: string;
  donorName: string;
  isAnonymous: boolean;
  message: string | null;
  status: DonationStatus;
  createdAt: Date;
}

export async function recalculateSeededProgramTotals(
  prisma: PrismaClient,
  programIds: string[],
): Promise<void> {
  for (const programId of programIds) {
    const program = await prisma.program.findUnique({
      where: { id: programId },
      select: { category: { select: { type: true } } },
    });
    const isZakatProgram = program?.category.type === ProgramCategoryType.ZAKAT;
    const fundType = isZakatProgram ? FundType.ZAKAT : FundType.DONATION;
    const inflowType = isZakatProgram
      ? LedgerEntryType.ZAKAT_IN
      : LedgerEntryType.DONATION_IN;

    const [ledgerAgg, donorCount] = await Promise.all([
      prisma.financialLedger.aggregate({
        where: {
          programId,
          fundType,
          entryType: {
            in: [inflowType, LedgerEntryType.REFUND_OUT, LedgerEntryType.ADJUSTMENT],
          },
        },
        _sum: { amount: true },
      }),
      prisma.donation.count({
        where: { programId, status: DonationStatus.PAID },
      }),
    ]);

    const rawSum = ledgerAgg._sum.amount?.toString() ?? "0";
    const collectedAmount = Number(rawSum) < 0 ? "0" : rawSum;
    await prisma.program.update({
      where: { id: programId },
      data: { collectedAmount, donorCount },
    });
  }
}

export async function seedDonations(
  prisma: PrismaClient,
  anchor: Date,
  users: SeededUsersResult,
  programs: Record<string, SeededProgramRef>,
  referrals: Record<string, SeededReferralRef>,
): Promise<SeededDonationRef[]> {
  const specs = buildDemoDonations(users, referrals);
  const seeded: SeededDonationRef[] = [];

  for (const spec of specs) {
    const program = programs[spec.programKey]!;
    const userId = spec.donorUserKey ? users.usersByKey[spec.donorUserKey]!.id : null;
    const referral = spec.referralKey ? referrals[spec.referralKey]! : null;
    const createdAt = daysAgo(anchor, spec.createdDaysAgo);
    const paidAt =
      spec.paidDaysAgo !== null ? daysAgo(anchor, spec.paidDaysAgo) : null;

    const existing = await prisma.donation.findUnique({
      where: { orderId: spec.orderId },
      select: {
        id: true,
        orderId: true,
        programId: true,
        donorName: true,
        isAnonymous: true,
        message: true,
        status: true,
        createdAt: true,
      },
    });

    if (existing) {
      seeded.push({ ...existing, programKey: spec.programKey });
      continue;
    }

    const created = await prisma.$transaction(async (tx) => {
      const donation = await tx.donation.create({
        data: {
          orderId: spec.orderId,
          programId: program.id,
          userId,
          donorName: spec.donorName,
          donorEmail: spec.donorEmail,
          donorPhone: spec.donorPhone,
          onBehalfOf: spec.onBehalfOf,
          amount: spec.amount,
          isAnonymous: spec.isAnonymous,
          message: spec.message,
          status: spec.status,
          paidAt,
          fundraiserReferralId: referral?.id ?? null,
          isDemo: true,
          createdAt,
        },
        select: {
          id: true,
          orderId: true,
          programId: true,
          donorName: true,
          isAnonymous: true,
          message: true,
          status: true,
          createdAt: true,
        },
      });

      await tx.paymentTransaction.create({
        data: {
          orderId: spec.orderId,
          provider: PaymentProvider.MIDTRANS,
          donationId: donation.id,
          grossAmount: spec.amount,
          currency: "IDR",
          status: spec.status,
          paymentType: spec.status === DonationStatus.PENDING ? null : "demo_qris",
          providerTransactionId: `demo-tx-${spec.orderId}`,
          rawResponse: {
            isDemo: true,
            seeded: true,
            order_id: spec.orderId,
            status: spec.status,
          },
          createdAt,
        },
      });

      const isZakatProgram = program.categoryType === ProgramCategoryType.ZAKAT;
      const fundType = isZakatProgram ? FundType.ZAKAT : FundType.DONATION;
      const inflowType = isZakatProgram
        ? LedgerEntryType.ZAKAT_IN
        : LedgerEntryType.DONATION_IN;

      if (
        spec.status === DonationStatus.PAID ||
        spec.status === DonationStatus.REFUNDED
      ) {
        await tx.financialLedger.create({
          data: {
            entryType: inflowType,
            fundType,
            amount: spec.amount,
            programId: program.id,
            referenceType: "Donation",
            referenceId: donation.id,
            description: `[DEMO] ${isZakatProgram ? "Zakat program" : "Donasi"} masuk ${spec.orderId}`,
            createdAt: paidAt ?? createdAt,
          },
        });
      }

      if (spec.status === DonationStatus.REFUNDED) {
        await tx.financialLedger.create({
          data: {
            entryType: LedgerEntryType.REFUND_OUT,
            fundType,
            amount: `-${spec.amount}`,
            programId: program.id,
            referenceType: "Donation",
            referenceId: donation.id,
            description: `[DEMO] Refund donasi ${spec.orderId}`,
            createdAt: paidAt ?? createdAt,
          },
        });
      }

      if (spec.status === DonationStatus.PAID && referral) {
        await tx.fundraiserAttribution.create({
          data: {
            donationId: donation.id,
            referralId: referral.id,
            createdAt: paidAt ?? createdAt,
          },
        });
      }

      if (
        spec.status === DonationStatus.PAID ||
        spec.status === DonationStatus.REFUNDED
      ) {
        await tx.auditLog.create({
          data: {
            actorType: AuditActorType.SYSTEM,
            action: "SEED_DEMO_PAYMENT",
            entityType: "Donation",
            entityId: donation.id,
            after: {
              orderId: spec.orderId,
              status: spec.status,
              amount: spec.amount,
              isDemo: true,
            },
            createdAt: paidAt ?? createdAt,
          },
        });
      }

      return donation;
    });

    seeded.push({ ...created, programKey: spec.programKey });
  }

  await recalculateSeededProgramTotals(
    prisma,
    Object.values(programs).map((p) => p.id),
  );

  return seeded;
}
