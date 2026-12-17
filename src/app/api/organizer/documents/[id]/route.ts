import { NextResponse } from "next/server";
import {
  deleteOrganizerDocument,
  getOrganizerDocumentSignedUrl,
} from "@/features/organizers/services/organizer-profile";
import { requireUser, UnauthorizedError } from "@/lib/auth/guards";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import {
  buildRateLimitExceededHeaders,
  checkOrganizerDocumentAccessRateLimit,
  extractClientIp,
} from "@/lib/utils/rate-limit";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const ip = extractClientIp(request.headers);
    const rateLimit = await checkOrganizerDocumentAccessRateLimit(user.id, ip);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan akses dokumen, coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
        },
        {
          status: 429,
          headers: buildRateLimitExceededHeaders(rateLimit.retryAfterSeconds),
        },
      );
    }

    const { id } = await context.params;
    const result = await getOrganizerDocumentSignedUrl(user, id, { ip });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.message },
        { status: result.statusCode },
      );
    }

    return NextResponse.json(
      { url: result.url, expiresInSeconds: result.expiresInSeconds },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("[organizer/documents] Gagal membuat tautan dokumen", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengakses dokumen." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  try {
    const user = await requireUser();
    const { id } = await context.params;
    const result = await deleteOrganizerDocument(user.id, id, {
      ip: extractClientIp(request.headers),
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.message },
        { status: result.statusCode },
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("[organizer/documents] Gagal menghapus dokumen", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menghapus dokumen." },
      { status: 500 },
    );
  }
}
