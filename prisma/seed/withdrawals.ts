import {
  AuditActorType,
  FundType,
  LedgerEntryType,
  WithdrawalStatus,
  type PrismaClient,
} from "@prisma/client";
import { daysAgo } from "./helpers";
import type { SeededProgramRef } from "./programs";
import type { SeededUsersResult } from "./users";

export interface DemoWithdrawalSpec {
  id: string;
  programKey: string;
  organizerKey: "organizer1" | "organizer2";
  amount: string;
  purpose: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: WithdrawalStatus;
  rejectionReason: string | null;
  transferReference: string | null;
  createdDaysAgo: number;
  reviewedDaysAgo: number | null;
  paidDaysAgo: number | null;
}

export const DEMO_WITHDRAWALS: DemoWithdrawalSpec[] = [
  {
    id: "demo_wd_1",
    programKey: "alquran_1",
    organizerKey: "organizer1",
    amount: "4000000.00",
    purpose:
      "[DEMO] Pencairan tahap pertama pengadaan mushaf belajar dan rak rumah baca pesisir.",
    bankName: "Bank Demo Syariah (CONTOH)",
    accountNumber: "0000000001",
    accountHolder: "Lembaga Demo Cahaya Harapan",
    status: WithdrawalStatus.PAID,
    rejectionReason: null,
    transferReference: "DEMO-TRF-0001",
    createdDaysAgo: 35,
    reviewedDaysAgo: 34,
    paidDaysAgo: 33,
  },
  {
    id: "demo_wd_2",
    programKey: "alquran_1",
    organizerKey: "organizer1",
    amount: "1500000.00",
    purpose:
      "[DEMO] Pencairan tahap kedua distribusi lanjutan mushaf belajar.",
    bankName: "Bank Demo Syariah (CONTOH)",
    accountNumber: "0000000002",
    accountHolder: "Lembaga Demo Cahaya Harapan",
    status: WithdrawalStatus.APPROVED,
    rejectionReason: null,
    transferReference: null,
    createdDaysAgo: 10,
    reviewedDaysAgo: 9,
    paidDaysAgo: null,
  },
  {
    id: "demo_wd_3",
    programKey: "alquran_1",
    organizerKey: "organizer1",
    amount: "500000.00",
    purpose:
      "[DEMO] Pengajuan pencairan biaya kirim perlengkapan rumah baca (menunggu review).",
    bankName: "Bank Demo Syariah (CONTOH)",
    accountNumber: "0000000003",
    accountHolder: "Lembaga Demo Cahaya Harapan",
    status: WithdrawalStatus.PENDING,
    rejectionReason: null,
    transferReference: null,
    createdDaysAgo: 3,
    reviewedDaysAgo: null,
    paidDaysAgo: null,
  },
  {
    id: "demo_wd_4",
    programKey: "sedekah_1",
    organizerKey: "organizer1",
    amount: "4500000.00",
    purpose:
      "[DEMO] Pencairan pengadaan paket pangan pokok keluarga rentan gelombang 1 & 2.",
    bankName: "Bank Contoh Nusantara (CONTOH)",
    accountNumber: "0000000004",
    accountHolder: "Lembaga Demo Cahaya Harapan",
    status: WithdrawalStatus.PAID,
    rejectionReason: null,
    transferReference: "DEMO-TRF-0004",
    createdDaysAgo: 30,
    reviewedDaysAgo: 29,
    paidDaysAgo: 28,
  },
  {
    id: "demo_wd_5",
    programKey: "sedekah_1",
    organizerKey: "organizer1",
    amount: "2000000.00",
    purpose:
      "[DEMO] Pengajuan contoh yang ditolak karena rincian biaya operasional belum lengkap.",
    bankName: "Bank Contoh Nusantara (CONTOH)",
    accountNumber: "0000000005",
    accountHolder: "Lembaga Demo Cahaya Harapan",
    status: WithdrawalStatus.REJECTED,
    rejectionReason:
      "Contoh alasan penolakan pencairan: lampirkan rencana anggaran yang lebih rinci.",
    transferReference: null,
    createdDaysAgo: 22,
    reviewedDaysAgo: 21,
    paidDaysAgo: null,
  },
  {
    id: "demo_wd_6",
    programKey: "wakaf_1",
    organizerKey: "organizer2",
    amount: "5000000.00",
    purpose:
      "[DEMO] Pencairan material pengeboran titik air bersih dan tangki penampungan.",
    bankName: "Bank Demo Syariah (CONTOH)",
    accountNumber: "0000000006",
    accountHolder: "Komunitas Demo Berbagi Bersama",
    status: WithdrawalStatus.PAID,
    rejectionReason: null,
    transferReference: "DEMO-TRF-0006",
    createdDaysAgo: 28,
    reviewedDaysAgo: 27,
    paidDaysAgo: 26,
  },
  {
    id: "demo_wd_7",
    programKey: "wakaf_1",
    organizerKey: "organizer2",
    amount: "1000000.00",
    purpose:
      "[DEMO] Pengajuan pencairan contoh yang dibatalkan oleh organizer sebelum diproses.",
    bankName: "Bank Demo Syariah (CONTOH)",
    accountNumber: "0000000007",
    accountHolder: "Komunitas Demo Berbagi Bersama",
    status: WithdrawalStatus.CANCELLED,
    rejectionReason: null,
    transferReference: null,
    createdDaysAgo: 14,
    reviewedDaysAgo: null,
    paidDaysAgo: null,
  },
];

async function getProgramAvailableCents(
  prisma: PrismaClient,
  programId: string,
): Promise<bigint> {
  const [ledgerAgg, reservedAgg] = await Promise.all([
    prisma.financialLedger.aggregate({
      where: {
        programId,
        fundType: FundType.DONATION,
        entryType: {
          in: [
            LedgerEntryType.DONATION_IN,
            LedgerEntryType.REFUND_OUT,
            LedgerEntryType.ADJUSTMENT,
          ],
        },
      },
      _sum: { amount: true },
    }),
    prisma.withdrawal.aggregate({
      where: {
        programId,
        status: {
          in: [
            WithdrawalStatus.PENDING,
            WithdrawalStatus.APPROVED,
            WithdrawalStatus.PAID,
          ],
        },
      },
      _sum: { amount: true },
    }),
  ]);

  const toCents = (raw: string | undefined) => {
    const val = Number(raw ?? "0");
    return BigInt(Math.round(val * 100));
  };
  return (
    toCents(ledgerAgg._sum.amount?.toString()) -
    toCents(reservedAgg._sum.amount?.toString())
  );
}

export async function seedWithdrawals(
  prisma: PrismaClient,
  anchor: Date,
  users: SeededUsersResult,
  programs: Record<string, SeededProgramRef>,
): Promise<Record<string, { id: string; programId: string; amount: string }>> {
  const result: Record<string, { id: string; programId: string; amount: string }> =
    {};

  for (const spec of DEMO_WITHDRAWALS) {
    const program = programs[spec.programKey]!;
    const organizerId = users.organizersByKey[spec.organizerKey]!.id;
    const createdAt = daysAgo(anchor, spec.createdDaysAgo);
    const reviewedAt =
      spec.reviewedDaysAgo !== null ? daysAgo(anchor, spec.reviewedDaysAgo) : null;
    const paidAt =
      spec.paidDaysAgo !== null ? daysAgo(anchor, spec.paidDaysAgo) : null;

    const existing = await prisma.withdrawal.findUnique({
      where: { id: spec.id },
      select: { id: true, programId: true, amount: true },
    });

    if (!existing) {
      const reservesBalance =
        spec.status === WithdrawalStatus.PENDING ||
        spec.status === WithdrawalStatus.APPROVED ||
        spec.status === WithdrawalStatus.PAID;

      if (reservesBalance) {
        const availableCents = await getProgramAvailableCents(prisma, program.id);
        const requestedCents = BigInt(Math.round(Number(spec.amount) * 100));
        if (requestedCents > availableCents) {
          throw new Error(
            `Seed withdrawal ${spec.id} (${spec.amount}) melebihi saldo tersedia program ${spec.programKey}.`,
          );
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.withdrawal.create({
          data: {
            id: spec.id,
            programId: program.id,
            organizerId,
            amount: spec.amount,
            purpose: spec.purpose,
            bankName: spec.bankName,
            accountNumber: spec.accountNumber,
            accountHolder: spec.accountHolder,
            status: spec.status,
            rejectionReason: spec.rejectionReason,
            reviewedById: reviewedAt ? users.adminId : null,
            reviewedAt,
            paidById: paidAt ? users.adminId : null,
            paidAt,
            transferReference: spec.transferReference,
            proofUrl: null,
            proofStorageKey: null,
            proofResourceType: null,
            isDemo: true,
            createdAt,
          },
        });

        if (spec.status === WithdrawalStatus.PAID) {
          await tx.financialLedger.create({
            data: {
              entryType: LedgerEntryType.WITHDRAWAL_OUT,
              fundType: FundType.DONATION,
              amount: `-${spec.amount}`,
              programId: program.id,
              referenceType: "Withdrawal",
              referenceId: spec.id,
              description: `[DEMO] Pencairan dana ${spec.transferReference ?? spec.id}`,
              createdAt: paidAt ?? createdAt,
            },
          });

          await tx.auditLog.create({
            data: {
              actorId: users.adminId,
              actorType: AuditActorType.ADMIN,
              action: "SEED_DEMO_WITHDRAWAL_PAID",
              entityType: "Withdrawal",
              entityId: spec.id,
              after: {
                programId: program.id,
                amount: spec.amount,
                isDemo: true,
              },
              createdAt: paidAt ?? createdAt,
            },
          });
        }
      });
    }

    result[spec.id] = {
      id: spec.id,
      programId: program.id,
      amount: spec.amount,
    };
  }

  return result;
}
