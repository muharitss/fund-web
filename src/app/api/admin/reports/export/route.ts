import { AuditActorType, type Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import {
  getPeriodicFinanceReport,
  type PeriodicFinanceReportData,
  type PeriodicReportRepository,
} from "@/features/ledger/services/get-periodic-finance-report";
import { renderFinanceReportPdf } from "@/features/ledger/services/render-finance-report-pdf";
import { getSiteSettings } from "@/features/settings/services/get-site-settings";
import {
  ForbiddenError,
  requireAdminPermission,
  UnauthorizedError,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { buildCsv } from "@/lib/utils/csv";
import { extractClientIp } from "@/lib/utils/rate-limit";
import {
  getDefaultJakartaMonthRange,
  periodicReportFilterSchema,
} from "@/lib/validations/admin-report";

export const runtime = "nodejs";

function buildPeriodicFinanceReportCsv(report: PeriodicFinanceReportData): string {
  const summaryHeaders = [
    "Jenis Dana",
    "Saldo Awal",
    "Total Masuk",
    "Koreksi & Refund",
    "Pencairan Keluar",
    "Mutasi Bersih",
    "Saldo Akhir",
  ];

  const summaryRows = [
    [
      "DONATION (Donasi/Sedekah/Wakaf)",
      report.donationCashflow.openingBalance,
      report.donationCashflow.inflow,
      report.donationCashflow.adjustmentsAndRefunds,
      report.donationCashflow.outflow,
      report.donationCashflow.netChange,
      report.donationCashflow.closingBalance,
    ],
    [
      "ZAKAT (Terpisah)",
      report.zakatCashflow.openingBalance,
      report.zakatCashflow.inflow,
      report.zakatCashflow.adjustmentsAndRefunds,
      report.zakatCashflow.outflow,
      report.zakatCashflow.netChange,
      report.zakatCashflow.closingBalance,
    ],
  ];

  const programHeaders = [
    "Program",
    "Kategori",
    "Organizer",
    "Donasi PAID Periode",
    "Jumlah Transaksi",
    "Pencairan PAID Periode",
    "Penyaluran Tercatat Periode",
    "Saldo Internal Ledger",
  ];

  const programRows = report.programRecaps.map((row) => [
    row.programTitle,
    row.categoryName,
    row.organizerName,
    row.paidDonations,
    row.paidDonationCount,
    row.withdrawalsPaid,
    row.distributionsRecorded,
    row.internalBalance,
  ]);

  return [
    buildCsv(
      ["Laporan Keuangan Periodik", "Periode Mulai (WIB)", "Periode Akhir (WIB)"],
      [["Pencatatan Internal Ledger", report.dateFrom, report.dateTo]],
    ),
    "",
    buildCsv(summaryHeaders, summaryRows),
    "",
    buildCsv(programHeaders, programRows),
  ].join("\n");
}

export interface FinanceReportExportDeps {
  requirePermission?: () => Promise<{ id: string }>;
  repo?: PeriodicReportRepository;
  getOrgName?: () => Promise<string>;
  writeExportAudit?: (input: {
    actorId: string;
    ip: string | null;
    after: Prisma.InputJsonValue;
  }) => Promise<void>;
}

export async function handleFinanceReportExportRequest(
  request: Request,
  deps: FinanceReportExportDeps = {},
): Promise<NextResponse> {
  let adminId: string;
  try {
    const admin = await (
      deps.requirePermission ?? (() => requireAdminPermission("FINANCE_MANAGE"))
    )();
    adminId = admin.id;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: "Autentikasi gagal." }, { status: 401 });
  }

  const url = new URL(request.url);
  const defaults = getDefaultJakartaMonthRange();
  const parsed = periodicReportFilterSchema.safeParse({
    dateFrom: url.searchParams.get("dateFrom") ?? defaults.dateFrom,
    dateTo: url.searchParams.get("dateTo") ?? defaults.dateTo,
    categoryId: url.searchParams.get("categoryId") || undefined,
    organizerId: url.searchParams.get("organizerId") || undefined,
    tab: url.searchParams.get("tab") ?? "donation",
    format: url.searchParams.get("format") ?? "csv",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Parameter laporan tidak valid." },
      { status: 400 },
    );
  }

  const report = await getPeriodicFinanceReport(parsed.data, { repo: deps.repo });
  const ip = extractClientIp(request.headers);

  const writeAudit =
    deps.writeExportAudit ??
    (async ({ actorId, ip: clientIp, after }) => {
      await writeAuditLog(prisma, {
        actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.FINANCE_REPORT_EXPORTED,
        entityType: "FinancialLedger",
        entityId: `periodic:${parsed.data.dateFrom}:${parsed.data.dateTo}`,
        after,
        ip: clientIp,
      });
    });

  await writeAudit({
    actorId: adminId,
    ip,
    after: {
      format: parsed.data.format,
      dateFrom: report.dateFrom,
      dateTo: report.dateTo,
      categoryId: report.categoryId ?? null,
      organizerId: report.organizerId ?? null,
      programCount: report.programRecaps.length,
    },
  });

  const filenameBase = `laporan-keuangan-${report.dateFrom}-sd-${report.dateTo}`;

  if (parsed.data.format === "pdf") {
    const orgName = await (
      deps.getOrgName ??
      (async () => (await getSiteSettings()).org.name || "Fund & Zakat")
    )();
    const pdfBytes = await renderFinanceReportPdf(report, orgName);
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filenameBase}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const csv = buildPeriodicFinanceReportCsv(report);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filenameBase}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: Request) {
  return handleFinanceReportExportRequest(request);
}
