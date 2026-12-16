import {
  DonationStatus,
  FundType,
  LedgerEntryType,
  PrayerStatus,
  ProgramCategoryType,
  WebhookEventResult,
  WithdrawalStatus,
  type PrismaClient,
} from "@prisma/client";
import { toMoneyCents } from "@/lib/utils/money";

export interface InvariantCheckResult {
  id: number;
  name: string;
  passed: boolean;
  violations: string[];
}

export interface VerifyFinanceReport {
  passed: boolean;
  checks: InvariantCheckResult[];
}

export interface FinanceVerifyClient {
  program: Pick<PrismaClient["program"], "findMany">;
  donation: Pick<PrismaClient["donation"], "findMany">;
  zakatTransaction: Pick<PrismaClient["zakatTransaction"], "findMany">;
  fidyahKafaratTransaction?: Pick<
    PrismaClient["fidyahKafaratTransaction"],
    "findMany"
  >;
  financialLedger: Pick<PrismaClient["financialLedger"], "findMany">;
  withdrawal: Pick<PrismaClient["withdrawal"], "findMany">;
  distribution: Pick<PrismaClient["distribution"], "findMany">;
  distributionReport: Pick<PrismaClient["distributionReport"], "findMany">;
  fundraiserAttribution: Pick<PrismaClient["fundraiserAttribution"], "findMany">;
  donationPrayer: Pick<PrismaClient["donationPrayer"], "findMany">;
  paymentWebhookEvent: Pick<PrismaClient["paymentWebhookEvent"], "findMany">;
}

const REAL_DONATION_ORDER_REGEX = /^DON-\d{8}-[0-9A-HJKMNP-TV-Z]{10}$/;
const REAL_ZAKAT_ORDER_REGEX = /^ZKT-\d{8}-[0-9A-HJKMNP-TV-Z]{10}$/;

/** Pemeriksaan baca-saja atas 10 invarian konsistensi keuangan sistem. */
export async function verifyFinancialInvariants(
  client: FinanceVerifyClient,
): Promise<VerifyFinanceReport> {
  const [
    programs,
    donations,
    zakatTxs,
    fidyahTxs,
    ledgers,
    withdrawals,
    distributions,
    reports,
    attributions,
    prayers,
    webhooks,
  ] = await Promise.all([
    client.program.findMany({
      select: {
        id: true,
        slug: true,
        collectedAmount: true,
        donorCount: true,
        category: { select: { type: true } },
      },
    }),
    client.donation.findMany({
      select: {
        id: true,
        orderId: true,
        programId: true,
        userId: true,
        amount: true,
        status: true,
        paidAt: true,
        isDemo: true,
        fundraiserReferralId: true,
      },
    }),
    client.zakatTransaction.findMany({
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        paidAt: true,
        isDemo: true,
      },
    }),
    client.fidyahKafaratTransaction
      ? client.fidyahKafaratTransaction.findMany({
          select: {
            id: true,
            orderId: true,
            amount: true,
            status: true,
            paidAt: true,
            isDemo: true,
          },
        })
      : Promise.resolve([]),
    client.financialLedger.findMany({
      select: {
        id: true,
        entryType: true,
        fundType: true,
        amount: true,
        programId: true,
        referenceType: true,
        referenceId: true,
      },
    }),
    client.withdrawal.findMany({
      select: {
        id: true,
        programId: true,
        amount: true,
        status: true,
      },
    }),
    client.distribution.findMany({
      select: {
        id: true,
        programId: true,
        amount: true,
      },
    }),
    client.distributionReport.findMany({
      select: {
        id: true,
        totalDistributed: true,
        items: { select: { distributionId: true } },
      },
    }),
    client.fundraiserAttribution.findMany({
      select: {
        id: true,
        donationId: true,
        referralId: true,
        referral: {
          select: {
            programId: true,
            fundraiser: { select: { userId: true } },
          },
        },
      },
    }),
    client.donationPrayer.findMany({
      select: {
        id: true,
        status: true,
        donationId: true,
      },
    }),
    client.paymentWebhookEvent.findMany({
      select: {
        id: true,
        dedupeKey: true,
        result: true,
      },
    }),
  ]);

  const programMap = new Map(programs.map((p) => [p.id, p]));
  const donationMap = new Map(donations.map((d) => [d.id, d]));
  const distributionMap = new Map(distributions.map((d) => [d.id, d]));

  const normalizeRefType = (raw: string): string => {
    const upper = raw.trim().toUpperCase();
    if (upper === "ZAKATTRANSACTION") return "ZAKAT";
    if (upper === "FIDYAHKAFARATTRANSACTION") return "FIDYAH_KAFARAT";
    return upper;
  };

  const ledgersByRef = new Map<string, typeof ledgers>();
  for (const entry of ledgers) {
    const key = `${normalizeRefType(entry.referenceType)}:${entry.referenceId}`;
    const list = ledgersByRef.get(key) ?? [];
    list.push(entry);
    ledgersByRef.set(key, list);
  }

  // 1. Program.collectedAmount & donorCount konsisten dengan donasi PAID + adjustment
  const inv1Violations: string[] = [];
  for (const program of programs) {
    const paidDonations = donations.filter(
      (d) => d.programId === program.id && d.status === DonationStatus.PAID,
    );
    const expectedDonorCount = paidDonations.length;
    const paidCents = paidDonations.reduce((acc, d) => acc + toMoneyCents(d.amount), 0n);

    const expectedFundType =
      program.category.type === ProgramCategoryType.ZAKAT
        ? FundType.ZAKAT
        : FundType.DONATION;
    const adjCents = ledgers
      .filter(
        (l) =>
          l.programId === program.id &&
          l.fundType === expectedFundType &&
          l.entryType === LedgerEntryType.ADJUSTMENT,
      )
      .reduce((acc, l) => acc + toMoneyCents(l.amount), 0n);

    const expectedCollectedCents = paidCents + adjCents > 0n ? paidCents + adjCents : 0n;
    const actualCollectedCents = toMoneyCents(program.collectedAmount);
    if (actualCollectedCents !== expectedCollectedCents) {
      inv1Violations.push(
        `Program ${program.slug} (${program.id}): collectedAmount=${actualCollectedCents} != expected=${expectedCollectedCents}`,
      );
    }
    if (program.donorCount !== expectedDonorCount) {
      inv1Violations.push(
        `Program ${program.slug} (${program.id}): donorCount=${program.donorCount} != expected=${expectedDonorCount}`,
      );
    }
  }
  for (const d of donations) {
    if (d.status !== DonationStatus.REFUNDED) continue;
    const refs = ledgersByRef.get(`DONATION:${d.id}`) ?? [];
    const inflow = refs.filter(
      (r) =>
        r.entryType === LedgerEntryType.DONATION_IN ||
        r.entryType === LedgerEntryType.ZAKAT_IN,
    );
    const refundOut = refs.filter((r) => r.entryType === LedgerEntryType.REFUND_OUT);
    if (inflow.length !== 1 || refundOut.length !== 1) {
      inv1Violations.push(
        `Donasi REFUNDED ${d.orderId} (${d.id}): inflow=${inflow.length}, refundOut=${refundOut.length}`,
      );
    }
  }

  // 2. Tiap donasi PAID punya tepat 1 inflow ledger & paidAt terisi
  const inv2Violations: string[] = [];
  for (const d of donations) {
    if (d.status !== DonationStatus.PAID) continue;
    if (!d.paidAt) {
      inv2Violations.push(`Donasi PAID ${d.orderId} (${d.id}): paidAt kosong`);
    }
    const program = programMap.get(d.programId);
    const isZakatProgram = program?.category.type === ProgramCategoryType.ZAKAT;
    const expectedEntryType = isZakatProgram
      ? LedgerEntryType.ZAKAT_IN
      : LedgerEntryType.DONATION_IN;
    const expectedFundType = isZakatProgram ? FundType.ZAKAT : FundType.DONATION;
    const refs = (ledgersByRef.get(`DONATION:${d.id}`) ?? []).filter(
      (l) => l.entryType === expectedEntryType && l.fundType === expectedFundType,
    );
    if (refs.length !== 1) {
      inv2Violations.push(
        `Donasi PAID ${d.orderId} (${d.id}): jumlah ledger ${expectedEntryType}=${refs.length} (harus 1)`,
      );
    } else if (toMoneyCents(refs[0]!.amount) !== toMoneyCents(d.amount)) {
      inv2Violations.push(
        `Donasi PAID ${d.orderId} (${d.id}): nominal ledger tidak sama dengan donasi`,
      );
    }
  }

  // 3. Tiap zakat PAID punya tepat 1 ZAKAT_IN (fundType=ZAKAT, programId=null); zakat REFUNDED punya 1 ZAKAT_IN & 1 REFUND_OUT
  const inv3Violations: string[] = [];
  for (const z of zakatTxs) {
    if (z.status === DonationStatus.PAID) {
      if (!z.paidAt) {
        inv3Violations.push(`Zakat PAID ${z.orderId} (${z.id}): paidAt kosong`);
      }
      const refs = (ledgersByRef.get(`ZAKAT:${z.id}`) ?? []).filter(
        (l) => l.entryType === LedgerEntryType.ZAKAT_IN && l.fundType === FundType.ZAKAT,
      );
      if (refs.length !== 1) {
        inv3Violations.push(
          `Zakat PAID ${z.orderId} (${z.id}): jumlah ledger ZAKAT_IN=${refs.length} (harus 1)`,
        );
      } else {
        if (refs[0]!.programId !== null) {
          inv3Violations.push(
            `Zakat PAID ${z.orderId} (${z.id}): ledger memiliki programId=${refs[0]!.programId}`,
          );
        }
        if (toMoneyCents(refs[0]!.amount) !== toMoneyCents(z.amount)) {
          inv3Violations.push(
            `Zakat PAID ${z.orderId} (${z.id}): nominal ledger tidak sama dengan transaksi`,
          );
        }
      }
    } else if (z.status === DonationStatus.REFUNDED) {
      const refs = ledgersByRef.get(`ZAKAT:${z.id}`) ?? [];
      const inflows = refs.filter(
        (l) => l.entryType === LedgerEntryType.ZAKAT_IN && l.fundType === FundType.ZAKAT,
      );
      const refunds = refs.filter(
        (l) => l.entryType === LedgerEntryType.REFUND_OUT && l.fundType === FundType.ZAKAT,
      );
      if (inflows.length !== 1 || refunds.length !== 1) {
        inv3Violations.push(
          `Zakat REFUNDED ${z.orderId} (${z.id}): ZAKAT_IN=${inflows.length}, REFUND_OUT=${refunds.length}`,
        );
      } else {
        const expectedCents = toMoneyCents(z.amount);
        if (toMoneyCents(inflows[0]!.amount) !== expectedCents) {
          inv3Violations.push(
            `Zakat REFUNDED ${z.orderId} (${z.id}): nominal ZAKAT_IN tidak sama dengan transaksi`,
          );
        }
        if (toMoneyCents(refunds[0]!.amount) !== -expectedCents) {
          inv3Violations.push(
            `Zakat REFUNDED ${z.orderId} (${z.id}): nominal REFUND_OUT tidak sama dengan -nominal transaksi`,
          );
        }
      }
    }
  }
  for (const l of ledgers) {
    if (normalizeRefType(l.referenceType) === "ZAKAT" && l.programId !== null) {
      inv3Violations.push(
        `Ledger ${l.id} milik ZakatTransaction memiliki programId=${l.programId}`,
      );
    }
  }

  // 4. Tidak ada transaksi PENDING/FAILED/EXPIRED/CANCELLED yang punya ledger inflow
  const inv4Violations: string[] = [];
  const inactiveStatuses = new Set<DonationStatus>([
    DonationStatus.PENDING,
    DonationStatus.FAILED,
    DonationStatus.EXPIRED,
    DonationStatus.CANCELLED,
  ]);
  for (const d of donations) {
    if (!inactiveStatuses.has(d.status)) continue;
    const refs = ledgersByRef.get(`DONATION:${d.id}`) ?? [];
    if (refs.length > 0) {
      inv4Violations.push(
        `Donasi ${d.status} ${d.orderId} (${d.id}) memiliki ${refs.length} entri ledger`,
      );
    }
  }
  for (const z of zakatTxs) {
    if (!inactiveStatuses.has(z.status)) continue;
    const refs = ledgersByRef.get(`ZAKAT:${z.id}`) ?? [];
    if (refs.length > 0) {
      inv4Violations.push(
        `Zakat ${z.status} ${z.orderId} (${z.id}) memiliki ${refs.length} entri ledger`,
      );
    }
  }

  // 5. Pencairan PAID <= dana masuk bersih program & saldo tersedia >= 0 & tepat 1 WITHDRAWAL_OUT
  const inv5Violations: string[] = [];
  for (const program of programs) {
    const isZakatProgram = program.category.type === ProgramCategoryType.ZAKAT;
    const expectedFundType = isZakatProgram ? FundType.ZAKAT : FundType.DONATION;
    const expectedInflowType = isZakatProgram
      ? LedgerEntryType.ZAKAT_IN
      : LedgerEntryType.DONATION_IN;

    const netInCents = ledgers
      .filter(
        (l) =>
          l.programId === program.id &&
          l.fundType === expectedFundType &&
          (l.entryType === expectedInflowType ||
            l.entryType === LedgerEntryType.REFUND_OUT ||
            l.entryType === LedgerEntryType.ADJUSTMENT),
      )
      .reduce((acc, l) => acc + toMoneyCents(l.amount), 0n);

    const paidWdCents = withdrawals
      .filter((w) => w.programId === program.id && w.status === WithdrawalStatus.PAID)
      .reduce((acc, w) => acc + toMoneyCents(w.amount), 0n);

    const reservedWdCents = withdrawals
      .filter(
        (w) =>
          w.programId === program.id &&
          (w.status === WithdrawalStatus.PENDING ||
            w.status === WithdrawalStatus.APPROVED ||
            w.status === WithdrawalStatus.PAID),
      )
      .reduce((acc, w) => acc + toMoneyCents(w.amount), 0n);

    if (paidWdCents > netInCents) {
      inv5Violations.push(
        `Program ${program.slug}: pencairan PAID (${paidWdCents}) > dana masuk bersih (${netInCents})`,
      );
    }
    if (netInCents - reservedWdCents < 0n) {
      inv5Violations.push(
        `Program ${program.slug}: saldo tersedia negatif (${netInCents - reservedWdCents})`,
      );
    }
  }
  for (const wd of withdrawals) {
    if (wd.status !== WithdrawalStatus.PAID) continue;
    const program = programMap.get(wd.programId);
    const expectedFundType =
      program?.category.type === ProgramCategoryType.ZAKAT
        ? FundType.ZAKAT
        : FundType.DONATION;
    const refs = (ledgersByRef.get(`WITHDRAWAL:${wd.id}`) ?? []).filter(
      (l) => l.entryType === LedgerEntryType.WITHDRAWAL_OUT,
    );
    if (refs.length !== 1) {
      inv5Violations.push(
        `Withdrawal PAID ${wd.id}: jumlah ledger WITHDRAWAL_OUT=${refs.length} (harus 1)`,
      );
    } else if (refs[0]!.fundType !== expectedFundType) {
      inv5Violations.push(
        `Withdrawal PAID ${wd.id}: fundType ledger=${refs[0]!.fundType} != ${expectedFundType}`,
      );
    }
  }

  // 6. Penyaluran per program <= pencairan PAID & totalDistributed laporan = jumlah itemnya
  const inv6Violations: string[] = [];
  for (const program of programs) {
    const paidWdCents = withdrawals
      .filter((w) => w.programId === program.id && w.status === WithdrawalStatus.PAID)
      .reduce((acc, w) => acc + toMoneyCents(w.amount), 0n);
    const distCents = distributions
      .filter((d) => d.programId === program.id)
      .reduce((acc, d) => acc + toMoneyCents(d.amount), 0n);
    if (distCents > paidWdCents) {
      inv6Violations.push(
        `Program ${program.slug}: penyaluran (${distCents}) > pencairan PAID (${paidWdCents})`,
      );
    }
  }
  for (const report of reports) {
    const sumItems = report.items.reduce((acc, item) => {
      const dist = distributionMap.get(item.distributionId);
      return acc + toMoneyCents(dist?.amount);
    }, 0n);
    const reportTotal = toMoneyCents(report.totalDistributed);
    if (sumItems !== reportTotal) {
      inv6Violations.push(
        `DistributionReport ${report.id}: totalDistributed=${reportTotal} != jumlah item=${sumItems}`,
      );
    }
  }

  // 7. Atribusi fundraiser: max 1/donasi, hanya PAID, referral cocok program, tanpa self-referral
  const inv7Violations: string[] = [];
  const seenDonationAttr = new Set<string>();
  for (const attr of attributions) {
    if (seenDonationAttr.has(attr.donationId)) {
      inv7Violations.push(`Donasi ${attr.donationId} memiliki lebih dari satu atribusi`);
    }
    seenDonationAttr.add(attr.donationId);

    const donation = donationMap.get(attr.donationId);
    if (!donation) {
      inv7Violations.push(`Atribusi ${attr.id} menunjuk donasi tidak ditemukan`);
      continue;
    }
    if (donation.status !== DonationStatus.PAID) {
      inv7Violations.push(
        `Atribusi ${attr.id} menunjuk donasi non-PAID ${donation.orderId} (${donation.status})`,
      );
    }
    if (attr.referral.programId !== donation.programId) {
      inv7Violations.push(
        `Atribusi ${attr.id}: referral program (${attr.referral.programId}) != donasi program (${donation.programId})`,
      );
    }
    if (donation.userId && donation.userId === attr.referral.fundraiser.userId) {
      inv7Violations.push(
        `Atribusi ${attr.id}: terdeteksi self-referral pada donasi ${donation.orderId}`,
      );
    }
  }

  // 8. Doa APPROVED hanya dari donasi PAID
  const inv8Violations: string[] = [];
  for (const prayer of prayers) {
    if (prayer.status !== PrayerStatus.APPROVED) continue;
    if (!prayer.donationId) {
      inv8Violations.push(`Doa APPROVED ${prayer.id} tidak terhubung ke donasi`);
      continue;
    }
    const donation = donationMap.get(prayer.donationId);
    if (!donation || donation.status !== DonationStatus.PAID) {
      inv8Violations.push(
        `Doa APPROVED ${prayer.id} terhubung ke donasi status ${donation?.status ?? "hilang"}`,
      );
    }
  }

  // 9. orderId unik & tidak ada duplikat webhook event PROCESSED
  const inv9Violations: string[] = [];
  const seenOrders = new Set<string>();
  for (const d of donations) {
    if (seenOrders.has(d.orderId)) {
      inv9Violations.push(`Duplikat orderId: ${d.orderId}`);
    }
    seenOrders.add(d.orderId);
  }
  for (const z of zakatTxs) {
    if (seenOrders.has(z.orderId)) {
      inv9Violations.push(`Duplikat orderId lintas donasi/zakat: ${z.orderId}`);
    }
    seenOrders.add(z.orderId);
  }
  const processedDedupe = new Set<string>();
  for (const ev of webhooks) {
    if (ev.result !== WebhookEventResult.PROCESSED || !ev.dedupeKey) continue;
    if (processedDedupe.has(ev.dedupeKey)) {
      inv9Violations.push(`Duplikat webhook event PROCESSED dedupeKey=${ev.dedupeKey}`);
    }
    processedDedupe.add(ev.dedupeKey);
  }

  // 10. Isolasi data demo: orderId demo berprefix DEMO-/DEMOZKT-, bukan format nyata
  const inv10Violations: string[] = [];
  for (const d of donations) {
    if (d.isDemo) {
      if (!d.orderId.startsWith("DEMO-") || REAL_DONATION_ORDER_REGEX.test(d.orderId)) {
        inv10Violations.push(
          `Donasi demo ${d.id} memiliki orderId tidak sesuai konvensi demo: ${d.orderId}`,
        );
      }
    } else if (d.orderId.startsWith("DEMO-") || d.orderId.startsWith("DEMOZKT-")) {
      inv10Violations.push(
        `Donasi non-demo ${d.id} memakai prefix orderId demo: ${d.orderId}`,
      );
    }
  }
  for (const z of zakatTxs) {
    if (z.isDemo) {
      if (!z.orderId.startsWith("DEMOZKT-") || REAL_ZAKAT_ORDER_REGEX.test(z.orderId)) {
        inv10Violations.push(
          `Zakat demo ${z.id} memiliki orderId tidak sesuai konvensi demo: ${z.orderId}`,
        );
      }
    } else if (z.orderId.startsWith("DEMO-") || z.orderId.startsWith("DEMOZKT-")) {
      inv10Violations.push(
        `Zakat non-demo ${z.id} memakai prefix orderId demo: ${z.orderId}`,
      );
    }
  }

  // 11. Konsistensi transaksi & ledger Fidyah/Kafarat (FundType.FIDYAH_KAFARAT)
  const inv11Violations: string[] = [];
  for (const f of fidyahTxs) {
    if (seenOrders.has(f.orderId)) {
      inv11Violations.push(`Duplikat orderId lintas transaksi: ${f.orderId}`);
    }
    seenOrders.add(f.orderId);
    const refs = ledgersByRef.get(`FIDYAH_KAFARAT:${f.id}`) ?? [];
    if (f.status === DonationStatus.PAID) {
      if (!f.paidAt) {
        inv11Violations.push(`Fidyah/Kafarat PAID ${f.orderId} (${f.id}): paidAt kosong`);
      }
      const inflows = refs.filter(
        (l) =>
          l.entryType === LedgerEntryType.FIDYAH_KAFARAT_IN &&
          l.fundType === FundType.FIDYAH_KAFARAT,
      );
      if (inflows.length !== 1) {
        inv11Violations.push(
          `Fidyah/Kafarat PAID ${f.orderId} (${f.id}): jumlah ledger FIDYAH_KAFARAT_IN=${inflows.length} (harus 1)`,
        );
      } else {
        if (inflows[0]!.programId !== null) {
          inv11Violations.push(
            `Fidyah/Kafarat PAID ${f.orderId} (${f.id}): ledger memiliki programId=${inflows[0]!.programId}`,
          );
        }
        if (toMoneyCents(inflows[0]!.amount) !== toMoneyCents(f.amount)) {
          inv11Violations.push(
            `Fidyah/Kafarat PAID ${f.orderId} (${f.id}): nominal ledger tidak sama dengan transaksi`,
          );
        }
      }
    } else if (f.status === DonationStatus.REFUNDED) {
      const inflows = refs.filter(
        (l) =>
          l.entryType === LedgerEntryType.FIDYAH_KAFARAT_IN &&
          l.fundType === FundType.FIDYAH_KAFARAT,
      );
      const refunds = refs.filter(
        (l) =>
          l.entryType === LedgerEntryType.REFUND_OUT &&
          l.fundType === FundType.FIDYAH_KAFARAT,
      );
      if (inflows.length !== 1 || refunds.length !== 1) {
        inv11Violations.push(
          `Fidyah/Kafarat REFUNDED ${f.orderId} (${f.id}): IN=${inflows.length}, REFUND_OUT=${refunds.length}`,
        );
      }
    } else if (inactiveStatuses.has(f.status) && refs.length > 0) {
      inv11Violations.push(
        `Fidyah/Kafarat ${f.status} ${f.orderId} (${f.id}) memiliki ${refs.length} entri ledger`,
      );
    }
  }
  for (const l of ledgers) {
    if (
      (l.fundType === FundType.FIDYAH_KAFARAT ||
        normalizeRefType(l.referenceType) === "FIDYAH_KAFARAT") &&
      l.programId !== null
    ) {
      inv11Violations.push(
        `Ledger ${l.id} milik Fidyah/Kafarat memiliki programId=${l.programId}`,
      );
    }
  }

  const checks: InvariantCheckResult[] = [
    {
      id: 1,
      name: "Konsistensi Program.collectedAmount, donorCount, dan refund",
      passed: inv1Violations.length === 0,
      violations: inv1Violations,
    },
    {
      id: 2,
      name: "Ledger inflow donasi PAID & paidAt terisi",
      passed: inv2Violations.length === 0,
      violations: inv2Violations,
    },
    {
      id: 3,
      name: "Ledger ZAKAT_IN zakat PAID terpisah dari Program",
      passed: inv3Violations.length === 0,
      violations: inv3Violations,
    },
    {
      id: 4,
      name: "Transaksi non-PAID tidak menambah total/ledger",
      passed: inv4Violations.length === 0,
      violations: inv4Violations,
    },
    {
      id: 5,
      name: "Pencairan PAID <= dana masuk bersih & saldo tidak negatif",
      passed: inv5Violations.length === 0,
      violations: inv5Violations,
    },
    {
      id: 6,
      name: "Penyaluran <= pencairan PAID & totalDistributed laporan cocok",
      passed: inv6Violations.length === 0,
      violations: inv6Violations,
    },
    {
      id: 7,
      name: "Atribusi fundraiser valid, unik, PAID, dan tanpa self-referral",
      passed: inv7Violations.length === 0,
      violations: inv7Violations,
    },
    {
      id: 8,
      name: "Doa APPROVED hanya dari donasi PAID",
      passed: inv8Violations.length === 0,
      violations: inv8Violations,
    },
    {
      id: 9,
      name: "Keunikan orderId dan idempotensi webhook",
      passed: inv9Violations.length === 0,
      violations: inv9Violations,
    },
    {
      id: 10,
      name: "Isolasi penanda dan format orderId data demo",
      passed: inv10Violations.length === 0,
      violations: inv10Violations,
    },
    {
      id: 11,
      name: "Konsistensi transaksi & ledger Fidyah/Kafarat (FundType.FIDYAH_KAFARAT)",
      passed: inv11Violations.length === 0,
      violations: inv11Violations,
    },
  ];

  return {
    passed: checks.every((c) => c.passed),
    checks,
  };
}
