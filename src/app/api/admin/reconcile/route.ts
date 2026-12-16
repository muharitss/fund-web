import { NextResponse } from "next/server";
import { AuditActorType } from "@prisma/client";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { reconcileTransaction } from "@/features/payments/services/reconcile";
import {
  ForbiddenError,
  requireAdminPermission,
  UnauthorizedError,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import {
  buildRateLimitExceededHeaders,
  checkReconcileRateLimit,
  extractClientIp,
  getDefaultRateLimitStore,
} from "@/lib/utils/rate-limit";
import { reconcileRequestSchema } from "@/lib/validations/donation";

export async function POST(request: Request) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  let adminId: string;
  try {
    const admin = await requireAdminPermission("FINANCE_MANAGE");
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = reconcileRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "orderId tidak valid." }, { status: 400 });
  }

  const ip = extractClientIp(request.headers);
  const limit = await checkReconcileRateLimit(
    `admin:${adminId}:${ip}`,
    parsed.data.orderId,
    getDefaultRateLimitStore(),
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu sering memeriksa status. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: buildRateLimitExceededHeaders(limit.retryAfterSeconds),
      },
    );
  }

  const result = await reconcileTransaction(parsed.data.orderId, ip);
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: result.statusCode });
  }

  await writeAuditLog(prisma, {
    actorId: adminId,
    actorType: AuditActorType.ADMIN,
    action: AUDIT_ACTIONS.PAYMENT_RECONCILED_BY_ADMIN,
    entityType: "PaymentTransaction",
    entityId: result.orderId,
    after: {
      status: result.status,
      paymentType: result.paymentType,
      paidAt: result.paidAt?.toISOString() ?? null,
    },
    ip,
  });

  return NextResponse.json({
    orderId: result.orderId,
    status: result.status,
    paymentType: result.paymentType,
    paidAt: result.paidAt,
  });
}
