import { NextResponse, type NextRequest } from "next/server";
import { DonationStatus } from "@prisma/client";
import { buildReceiptData } from "@/features/receipts/services/build-receipt-data";
import { renderReceiptPdf } from "@/features/receipts/services/render-receipt-pdf";
import { getCurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { verifyPayloadToken } from "@/lib/security/signed-token";
import {
  buildRateLimitExceededHeaders,
  checkGuestLookupRateLimit,
  extractClientIp,
} from "@/lib/utils/rate-limit";
import { matchesTransactionContact } from "@/lib/validations/donation-lookup";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ orderId: string }> },
) {
  const { orderId } = await context.params;
  const cleanOrderId = decodeURIComponent(orderId).trim().toUpperCase();
  const data = await buildReceiptData(cleanOrderId);

  if (!data) {
    return NextResponse.json(
      { error: "Transaksi tidak ditemukan." },
      { status: 404 },
    );
  }

  const currentUser = await getCurrentUser();
  const token = request.nextUrl.searchParams.get("token")?.trim();
  const contact = request.nextUrl.searchParams.get("contact")?.trim();

  let authorized = false;

  if (currentUser) {
    if (
      hasAdminPermission(currentUser, "FINANCE_VIEW") ||
      (data.userId !== null && data.userId === currentUser.id)
    ) {
      authorized = true;
    }
  }

  if (!authorized && token) {
    const verified = verifyPayloadToken<{ orderId: string; exp: number }>(
      "guest-receipt",
      token,
    );
    if (verified && verified.orderId === data.orderId) {
      authorized = true;
    }
  }

  if (!authorized && contact) {
    const ip = extractClientIp(request.headers);
    const limit = await checkGuestLookupRateLimit(ip);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
        },
        {
          status: 429,
          headers: buildRateLimitExceededHeaders(limit.retryAfterSeconds),
        },
      );
    }
    if (matchesTransactionContact(contact, data.donorEmail, data.donorPhone)) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json(
      {
        error:
          "Akses ditolak. Masuk sebagai pemilik transaksi atau sertakan verifikasi kontak yang sah.",
      },
      { status: currentUser ? 403 : 401 },
    );
  }

  if (data.status !== DonationStatus.PAID) {
    return NextResponse.json(
      {
        error:
          "Dokumen kwitansi/BSZ hanya diterbitkan untuk transaksi berstatus PAID.",
      },
      { status: 400 },
    );
  }

  const pdfBytes = await renderReceiptPdf(data);
  const filename = `${data.documentNumber}.pdf`;

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
