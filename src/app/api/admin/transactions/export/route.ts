import { AuditActorType, DonationStatus, Role, ZakatType } from "@prisma/client";
import { NextResponse } from "next/server";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import {
  buildDonationWhere,
  buildZakatWhere,
} from "@/features/admin/services/list-transactions";
import { ForbiddenError, requireRole, UnauthorizedError } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { extractClientIp } from "@/lib/utils/rate-limit";

function escapeCsvCell(raw: string): string {
  const safePrefix = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safePrefix.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  let adminId: string;
  try {
    const admin = await requireRole(Role.ADMIN);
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
  const type = url.searchParams.get("type") === "zakat" ? "zakat" : "donation";
  const statusRaw = url.searchParams.get("status") ?? "";
  const status = Object.values(DonationStatus).includes(statusRaw as DonationStatus)
    ? (statusRaw as DonationStatus)
    : undefined;
  const q = url.searchParams.get("q") ?? undefined;
  const dateFrom = url.searchParams.get("dateFrom") ?? undefined;
  const dateTo = url.searchParams.get("dateTo") ?? undefined;

  const lines: string[] = [];

  if (type === "donation") {
    const programId = url.searchParams.get("programId") ?? undefined;
    const rows = await prisma.donation.findMany({
      where: buildDonationWhere({ q, status, programId, dateFrom, dateTo }),
      orderBy: { createdAt: "desc" },
      take: 2000,
      select: {
        orderId: true,
        donorName: true,
        isAnonymous: true,
        amount: true,
        status: true,
        paidAt: true,
        createdAt: true,
        program: { select: { title: true } },
      },
    });

    lines.push(
      ["Order ID", "Program", "Nama Donatur", "Anonim", "Nominal", "Status", "Waktu Lunas", "Dibuat"]
        .map(escapeCsvCell)
        .join(","),
    );

    for (const r of rows) {
      lines.push(
        [
          r.orderId,
          r.program.title,
          r.isAnonymous ? "Hamba Allah" : r.donorName,
          r.isAnonymous ? "Ya" : "Tidak",
          r.amount.toString(),
          r.status,
          r.paidAt?.toISOString() ?? "",
          r.createdAt.toISOString(),
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  } else {
    const zakatRaw = url.searchParams.get("zakatType") ?? "";
    const zakatType = Object.values(ZakatType).includes(zakatRaw as ZakatType)
      ? (zakatRaw as ZakatType)
      : undefined;
    const rows = await prisma.zakatTransaction.findMany({
      where: buildZakatWhere({ q, status, zakatType, dateFrom, dateTo }),
      orderBy: { createdAt: "desc" },
      take: 2000,
      select: {
        orderId: true,
        muzakkiName: true,
        isAnonymous: true,
        zakatType: true,
        amount: true,
        status: true,
        paidAt: true,
        createdAt: true,
      },
    });

    lines.push(
      ["Order ID", "Jenis Zakat", "Muzakki", "Anonim", "Nominal", "Status", "Waktu Lunas", "Dibuat"]
        .map(escapeCsvCell)
        .join(","),
    );

    for (const r of rows) {
      lines.push(
        [
          r.orderId,
          r.zakatType,
          r.isAnonymous ? "Hamba Allah" : r.muzakkiName,
          r.isAnonymous ? "Ya" : "Tidak",
          r.amount.toString(),
          r.status,
          r.paidAt?.toISOString() ?? "",
          r.createdAt.toISOString(),
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  }

  await writeAuditLog(prisma, {
    actorId: adminId,
    actorType: AuditActorType.ADMIN,
    action: AUDIT_ACTIONS.ADMIN_DATA_EXPORTED,
    entityType: type === "donation" ? "Donation" : "ZakatTransaction",
    entityId: `export:${type}`,
    after: {
      type,
      rowCount: lines.length - 1,
      filters: { q: q ?? null, status: status ?? null, dateFrom: dateFrom ?? null, dateTo: dateTo ?? null },
    },
    ip: extractClientIp(request.headers),
  });

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
