import {
  AuditActorType,
  DonationStatus,
  FundType,
  LedgerEntryType,
  PaymentProvider,
  ZakatType,
  type Prisma,
  type PrismaClient,
} from "@prisma/client";
import {
  calculateZakat,
  type ZakatCalculationInput,
} from "../../src/features/zakat/calculators";
import type { ActiveZakatConfig } from "../../src/features/zakat/services/get-active-config";
import { daysAgo } from "./helpers";
import type { SeededUsersResult } from "./users";

export interface DemoZakatTxSpec {
  orderId: string;
  userKey: string | null;
  muzakkiName: string;
  muzakkiEmail: string | null;
  muzakkiPhone: string | null;
  isAnonymous: boolean;
  status: DonationStatus;
  createdDaysAgo: number;
  paidDaysAgo: number | null;
  calculation: ZakatCalculationInput;
}

export const DEMO_ZAKAT_SPECS: DemoZakatTxSpec[] = [
  {
    orderId: "DEMOZKT-20260101-ZKT001",
    userKey: "donatur1",
    muzakkiName: "Ahmad Pratama (Demo)",
    muzakkiEmail: "donatur1@demo.fundzakat.test",
    muzakkiPhone: "081200000101",
    isAnonymous: false,
    status: DonationStatus.PAID,
    createdDaysAgo: 65,
    paidDaysAgo: 65,
    calculation: {
      zakatType: "INCOME",
      period: "MONTHLY",
      monthlyIncome: 15_000_000,
      otherMonthlyIncome: 2_000_000,
      monthlyDebt: 1_000_000,
    },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT002",
    userKey: "donatur2",
    muzakkiName: "Siti Aminah (Demo)",
    muzakkiEmail: "donatur2@demo.fundzakat.test",
    muzakkiPhone: "081200000102",
    isAnonymous: true,
    status: DonationStatus.PAID,
    createdDaysAgo: 52,
    paidDaysAgo: 52,
    calculation: {
      zakatType: "INCOME",
      period: "YEARLY",
      monthlyIncome: 144_000_000,
      otherMonthlyIncome: 0,
      monthlyDebt: 0,
    },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT003",
    userKey: null,
    muzakkiName: "Muzakki Tamu 1 (Demo)",
    muzakkiEmail: "muzakki.tamu1@demo.fundzakat.test",
    muzakkiPhone: "081200200003",
    isAnonymous: false,
    status: DonationStatus.PAID,
    createdDaysAgo: 44,
    paidDaysAgo: 44,
    calculation: {
      zakatType: "INCOME",
      period: "MONTHLY",
      monthlyIncome: 11_000_000,
      otherMonthlyIncome: 500_000,
      monthlyDebt: 500_000,
    },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT004",
    userKey: "donatur3",
    muzakkiName: "Budi Santoso (Demo)",
    muzakkiEmail: "donatur3@demo.fundzakat.test",
    muzakkiPhone: "081200000103",
    isAnonymous: false,
    status: DonationStatus.PENDING,
    createdDaysAgo: 4,
    paidDaysAgo: null,
    calculation: {
      zakatType: "INCOME",
      period: "MONTHLY",
      monthlyIncome: 14_000_000,
      otherMonthlyIncome: 1_000_000,
      monthlyDebt: 0,
    },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT005",
    userKey: null,
    muzakkiName: "Muzakki Tamu 2 (Demo)",
    muzakkiEmail: "muzakki.tamu2@demo.fundzakat.test",
    muzakkiPhone: null,
    isAnonymous: true,
    status: DonationStatus.FAILED,
    createdDaysAgo: 20,
    paidDaysAgo: null,
    calculation: {
      zakatType: "INCOME",
      period: "MONTHLY",
      monthlyIncome: 20_000_000,
      otherMonthlyIncome: 0,
      monthlyDebt: 2_000_000,
    },
  },
  // MAAL (5)
  {
    orderId: "DEMOZKT-20260101-ZKT006",
    userKey: "donatur1",
    muzakkiName: "Ahmad Pratama (Demo)",
    muzakkiEmail: "donatur1@demo.fundzakat.test",
    muzakkiPhone: "081200000101",
    isAnonymous: false,
    status: DonationStatus.PAID,
    createdDaysAgo: 60,
    paidDaysAgo: 60,
    calculation: {
      zakatType: "MAAL",
      savings: 150_000_000,
      goldSilver: 30_000_000,
      investments: 20_000_000,
      receivables: 0,
      businessAssets: 0,
      debtDue: 10_000_000,
      haulMet: true,
    },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT007",
    userKey: "donatur4",
    muzakkiName: "Dewi Lestari (Demo)",
    muzakkiEmail: "donatur4@demo.fundzakat.test",
    muzakkiPhone: "081200000104",
    isAnonymous: false,
    status: DonationStatus.PAID,
    createdDaysAgo: 38,
    paidDaysAgo: 38,
    calculation: {
      zakatType: "MAAL",
      savings: 100_000_000,
      goldSilver: 50_000_000,
      investments: 0,
      receivables: 10_000_000,
      businessAssets: 0,
      debtDue: 5_000_000,
      haulMet: true,
    },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT008",
    userKey: null,
    muzakkiName: "Muzakki Tamu 3 (Demo)",
    muzakkiEmail: "muzakki.tamu3@demo.fundzakat.test",
    muzakkiPhone: "081200200008",
    isAnonymous: true,
    status: DonationStatus.PAID,
    createdDaysAgo: 25,
    paidDaysAgo: 25,
    calculation: {
      zakatType: "MAAL",
      savings: 200_000_000,
      goldSilver: 0,
      investments: 50_000_000,
      receivables: 0,
      businessAssets: 0,
      debtDue: 0,
      haulMet: true,
    },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT009",
    userKey: "donatur5",
    muzakkiName: "Hasan Basri (Demo)",
    muzakkiEmail: "donatur5@demo.fundzakat.test",
    muzakkiPhone: "081200000105",
    isAnonymous: false,
    status: DonationStatus.EXPIRED,
    createdDaysAgo: 15,
    paidDaysAgo: null,
    calculation: {
      zakatType: "MAAL",
      savings: 135_000_000,
      goldSilver: 0,
      investments: 0,
      receivables: 0,
      businessAssets: 0,
      debtDue: 0,
      haulMet: true,
    },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT010",
    userKey: "donatur2",
    muzakkiName: "Siti Aminah (Demo)",
    muzakkiEmail: "donatur2@demo.fundzakat.test",
    muzakkiPhone: "081200000102",
    isAnonymous: false,
    status: DonationStatus.PENDING,
    createdDaysAgo: 2,
    paidDaysAgo: null,
    calculation: {
      zakatType: "MAAL",
      savings: 140_000_000,
      goldSilver: 20_000_000,
      investments: 0,
      receivables: 0,
      businessAssets: 0,
      debtDue: 10_000_000,
      haulMet: true,
    },
  },
  // FITRAH (4)
  {
    orderId: "DEMOZKT-20260101-ZKT011",
    userKey: "donatur1",
    muzakkiName: "Ahmad Pratama (Demo)",
    muzakkiEmail: "donatur1@demo.fundzakat.test",
    muzakkiPhone: "081200000101",
    isAnonymous: false,
    status: DonationStatus.PAID,
    createdDaysAgo: 30,
    paidDaysAgo: 30,
    calculation: { zakatType: "FITRAH", personCount: 4, paymentMode: "MONEY" },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT012",
    userKey: "donatur2",
    muzakkiName: "Siti Aminah (Demo)",
    muzakkiEmail: "donatur2@demo.fundzakat.test",
    muzakkiPhone: "081200000102",
    isAnonymous: false,
    status: DonationStatus.PAID,
    createdDaysAgo: 21,
    paidDaysAgo: 21,
    calculation: { zakatType: "FITRAH", personCount: 3, paymentMode: "RICE" },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT013",
    userKey: null,
    muzakkiName: "Muzakki Tamu 4 (Demo)",
    muzakkiEmail: null,
    muzakkiPhone: "081200200013",
    isAnonymous: true,
    status: DonationStatus.PAID,
    createdDaysAgo: 10,
    paidDaysAgo: 10,
    calculation: { zakatType: "FITRAH", personCount: 2, paymentMode: "MONEY" },
  },
  {
    orderId: "DEMOZKT-20260101-ZKT014",
    userKey: "donatur3",
    muzakkiName: "Budi Santoso (Demo)",
    muzakkiEmail: "donatur3@demo.fundzakat.test",
    muzakkiPhone: "081200000103",
    isAnonymous: false,
    status: DonationStatus.CANCELLED,
    createdDaysAgo: 8,
    paidDaysAgo: null,
    calculation: { zakatType: "FITRAH", personCount: 5, paymentMode: "MONEY" },
  },
];

export async function seedZakatTransactions(
  prisma: PrismaClient,
  anchor: Date,
  users: SeededUsersResult,
  config: ActiveZakatConfig | null,
): Promise<void> {
  if (!config) return;

  for (const spec of DEMO_ZAKAT_SPECS) {
    const existing = await prisma.zakatTransaction.findUnique({
      where: { orderId: spec.orderId },
      select: { id: true },
    });
    if (existing) continue;

    const result = calculateZakat(spec.calculation, config);
    if (!result.isObligatory || result.zakatAmount <= 0) {
      throw new Error(
        `Seed zakat ${spec.orderId} tidak menghasilkan nominal wajib zakat.`,
      );
    }

    const amountStr = `${result.zakatAmount}.00`;
    const createdAt = daysAgo(anchor, spec.createdDaysAgo);
    const paidAt =
      spec.paidDaysAgo !== null ? daysAgo(anchor, spec.paidDaysAgo) : null;
    const userId = spec.userKey ? users.usersByKey[spec.userKey]!.id : null;

    const snapshot: Prisma.InputJsonValue = {
      zakatType: spec.calculation.zakatType,
      input: spec.calculation as unknown as Prisma.InputJsonValue,
      config: {
        id: config.id,
        effectiveFrom: config.effectiveFrom,
        goldPricePerGram: config.goldPricePerGram,
        nisabGoldGrams: config.nisabGoldGrams,
        nisabIncomeMonthly: config.nisabIncomeMonthly,
        nisabMaal: config.nisabMaal,
        rateIncome: config.rateIncome,
        rateMaal: config.rateMaal,
        fitrahAmountPerPerson: config.fitrahAmountPerPerson,
        fitrahRiceKgPerPerson: config.fitrahRiceKgPerPerson,
        hijriYear: config.hijriYear,
        sourceNote: config.sourceNote,
      },
      calculatedAmount: result.zakatAmount,
      finalAmount: result.zakatAmount,
      result: result as unknown as Prisma.InputJsonValue,
    };

    await prisma.$transaction(async (tx) => {
      const zakatTx = await tx.zakatTransaction.create({
        data: {
          orderId: spec.orderId,
          userId,
          muzakkiName: spec.muzakkiName,
          muzakkiEmail: spec.muzakkiEmail,
          muzakkiPhone: spec.muzakkiPhone,
          zakatType: spec.calculation.zakatType as ZakatType,
          amount: amountStr,
          calculationSnapshot: snapshot,
          configId: config.id,
          status: spec.status,
          paidAt,
          isAnonymous: spec.isAnonymous,
          isDemo: true,
          createdAt,
        },
        select: { id: true },
      });

      await tx.paymentTransaction.create({
        data: {
          orderId: spec.orderId,
          provider: PaymentProvider.MIDTRANS,
          zakatTransactionId: zakatTx.id,
          grossAmount: amountStr,
          currency: "IDR",
          status: spec.status,
          paymentType: spec.status === DonationStatus.PENDING ? null : "demo_va",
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

      if (spec.status === DonationStatus.PAID) {
        await tx.financialLedger.create({
          data: {
            entryType: LedgerEntryType.ZAKAT_IN,
            fundType: FundType.ZAKAT,
            amount: amountStr,
            programId: null,
            referenceType: "ZakatTransaction",
            referenceId: zakatTx.id,
            description: `[DEMO] Zakat masuk ${spec.orderId}`,
            createdAt: paidAt ?? createdAt,
          },
        });

        await tx.auditLog.create({
          data: {
            actorType: AuditActorType.SYSTEM,
            action: "SEED_DEMO_ZAKAT_PAID",
            entityType: "ZakatTransaction",
            entityId: zakatTx.id,
            after: {
              orderId: spec.orderId,
              amount: amountStr,
              zakatType: spec.calculation.zakatType,
              isDemo: true,
            },
            createdAt: paidAt ?? createdAt,
          },
        });
      }
    });
  }
}
