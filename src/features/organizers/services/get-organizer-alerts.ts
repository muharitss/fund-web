import "server-only";
import {
  OrganizerLPJStatus,
  ProgramStatus,
  VerificationDocumentType,
  WithdrawalStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { formatDate } from "@/lib/utils/format";
import { DOC_TYPE_LABELS } from "@/lib/validations/organizer";

export type OrganizerAlertKind =
  | "PROGRAM_DEADLINE"
  | "WITHDRAWAL_REPORT_OVERDUE"
  | "DOCUMENT_EXPIRY";

export interface OrganizerOperationalAlert {
  id: string;
  kind: OrganizerAlertKind;
  severity: "danger" | "warning";
  title: string;
  description: string;
  actionUrl: string;
  actionLabel: string;
}

export interface OrganizerAlertsData {
  activeProgramsWithEndDate: Array<{
    id: string;
    title: string;
    endDate: Date;
    latestUpdateAt: Date | null;
  }>;
  paidWithdrawals: Array<{
    id: string;
    programId: string;
    programTitle: string;
    paidAt: Date;
    hasSubmittedOrApprovedLpj: boolean;
    latestProgramUpdateAt?: Date | null;
  }>;
  documentsWithExpiry: Array<{
    id: string;
    docType: VerificationDocumentType;
    expiresAt: Date;
  }>;
}

export interface OrganizerAlertsRepository {
  fetchAlertsData(organizerId: string): Promise<OrganizerAlertsData>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const prismaRepo: OrganizerAlertsRepository = {
  async fetchAlertsData(organizerId) {
    const [programs, withdrawals, documents] = await Promise.all([
      prisma.program.findMany({
        where: {
          organizerId,
          status: ProgramStatus.ACTIVE,
        },
        select: {
          id: true,
          title: true,
          endDate: true,
          updates: {
            where: { isHidden: false },
            orderBy: { publishedAt: "desc" },
            take: 1,
            select: { publishedAt: true },
          },
        },
      }),
      prisma.withdrawal.findMany({
        where: {
          organizerId,
          status: WithdrawalStatus.PAID,
          paidAt: { not: null },
        },
        select: {
          id: true,
          programId: true,
          paidAt: true,
          program: {
            select: {
              title: true,
              updates: {
                where: { isHidden: false },
                orderBy: { publishedAt: "desc" },
                take: 1,
                select: { publishedAt: true },
              },
            },
          },
          lpjSubmissions: {
            where: {
              status: {
                in: [OrganizerLPJStatus.SUBMITTED, OrganizerLPJStatus.APPROVED],
              },
            },
            take: 1,
            select: { id: true },
          },
        },
      }),
      prisma.verificationDocument.findMany({
        where: {
          organizerId,
          expiresAt: { not: null },
        },
        select: {
          id: true,
          docType: true,
          expiresAt: true,
        },
      }),
    ]);

    return {
      activeProgramsWithEndDate: programs.flatMap((p) =>
        p.endDate
          ? [
              {
                id: p.id,
                title: p.title,
                endDate: p.endDate,
                latestUpdateAt: p.updates[0]?.publishedAt ?? null,
              },
            ]
          : [],
      ),
      paidWithdrawals: withdrawals.flatMap((w) =>
        w.paidAt
          ? [
              {
                id: w.id,
                programId: w.programId,
                programTitle: w.program.title,
                paidAt: w.paidAt,
                hasSubmittedOrApprovedLpj: w.lpjSubmissions.length > 0,
                latestProgramUpdateAt: w.program.updates[0]?.publishedAt ?? null,
              },
            ]
          : [],
      ),
      documentsWithExpiry: documents.flatMap((d) =>
        d.expiresAt
          ? [
              {
                id: d.id,
                docType: d.docType,
                expiresAt: d.expiresAt,
              },
            ]
          : [],
      ),
    };
  },
};

export async function getOrganizerOperationalAlerts(
  organizerId: string,
  deps: { repo?: OrganizerAlertsRepository; now?: () => Date } = {},
): Promise<OrganizerOperationalAlert[]> {
  const repo = deps.repo ?? prismaRepo;
  const now = (deps.now ?? (() => new Date()))();
  const data = await repo.fetchAlertsData(organizerId);

  const alerts: OrganizerOperationalAlert[] = [];
  const latestUpdateByProgram = new Map<string, Date>();
  for (const p of data.activeProgramsWithEndDate) {
    if (p.latestUpdateAt) {
      latestUpdateByProgram.set(p.id, p.latestUpdateAt);
    }
    const diffMs = p.endDate.getTime() - now.getTime();
    if (diffMs <= 7 * DAY_MS) {
      const expired = diffMs < 0;
      const daysLeft = Math.max(0, Math.ceil(diffMs / DAY_MS));
      alerts.push({
        id: `program-deadline-${p.id}`,
        kind: "PROGRAM_DEADLINE",
        severity: expired ? "danger" : "warning",
        title: expired
          ? `Batas waktu program "${p.title}" telah lewat`
          : `Program "${p.title}" berakhir dalam ${daysLeft} hari`,
        description: `Batas waktu berakhir pada ${formatDate(p.endDate, "short")} WIB. Segera siapkan kabar terbaru atau ajukan penyelesaian program.`,
        actionUrl: `/organizer/program/${p.id}`,
        actionLabel: "Lihat Program",
      });
    }
  }

  for (const wd of data.paidWithdrawals) {
    const ageMs = now.getTime() - wd.paidAt.getTime();
    if (ageMs <= 14 * DAY_MS) continue;
    if (wd.hasSubmittedOrApprovedLpj) continue;

    const latestUpdate =
      wd.latestProgramUpdateAt ?? latestUpdateByProgram.get(wd.programId);
    if (latestUpdate && latestUpdate.getTime() >= wd.paidAt.getTime()) {
      continue;
    }

    const daysSincePaid = Math.floor(ageMs / DAY_MS);
    alerts.push({
      id: `wd-overdue-${wd.id}`,
      kind: "WITHDRAWAL_REPORT_OVERDUE",
      severity: daysSincePaid > 30 ? "danger" : "warning",
      title: `Belum ada kabar/LPJ untuk pencairan "${wd.programTitle}"`,
      description: `Dana cair ${daysSincePaid} hari lalu (${formatDate(wd.paidAt, "short")}). Segera kirim LPJ atau publikasikan kabar penyaluran agar donatur tetap percaya.`,
      actionUrl: "/organizer/pencairan",
      actionLabel: "Ajukan LPJ",
    });
  }

  for (const doc of data.documentsWithExpiry) {
    const diffMs = doc.expiresAt.getTime() - now.getTime();
    if (diffMs > 30 * DAY_MS) continue;
    const expired = diffMs < 0;
    const daysLeft = Math.max(0, Math.ceil(diffMs / DAY_MS));
    const docLabel = DOC_TYPE_LABELS[doc.docType] ?? doc.docType;

    alerts.push({
      id: `doc-expiry-${doc.id}`,
      kind: "DOCUMENT_EXPIRY",
      severity: expired ? "danger" : "warning",
      title: expired
        ? `${docLabel} sudah kedaluwarsa`
        : `${docLabel} kedaluwarsa dalam ${daysLeft} hari`,
      description: `Masa berlaku berakhir pada ${formatDate(doc.expiresAt, "short")} WIB. Perbarui dokumen di halaman profil organizer.`,
      actionUrl: "/organizer/profil",
      actionLabel: "Perbarui Dokumen",
    });
  }

  return alerts.sort((a, b) => {
    if (a.severity === b.severity) return 0;
    return a.severity === "danger" ? -1 : 1;
  });
}
