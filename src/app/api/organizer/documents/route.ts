import { NextResponse } from "next/server";
import { uploadOrganizerDocument } from "@/features/organizers/services/organizer-profile";
import { requireUser, UnauthorizedError } from "@/lib/auth/guards";
import { DOCUMENT_MAX_SIZE_BYTES } from "@/lib/cloudinary/upload";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import {
  buildRateLimitExceededHeaders,
  checkOrganizerDocumentUploadRateLimit,
  extractClientIp,
} from "@/lib/utils/rate-limit";

export async function POST(request: Request) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  try {
    const user = await requireUser();
    const ip = extractClientIp(request.headers);
    const rateLimit = await checkOrganizerDocumentUploadRateLimit(user.id, ip);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan unggah dokumen, coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
        },
        {
          status: 429,
          headers: buildRateLimitExceededHeaders(rateLimit.retryAfterSeconds),
        },
      );
    }

    const formData = await request.formData();
    const docType = formData.get("docType");
    const entry = formData.get("file");

    if (!(entry instanceof File) || entry.size === 0) {
      return NextResponse.json(
        { error: "Pilih berkas dokumen terlebih dahulu." },
        { status: 400 },
      );
    }

    if (entry.size > DOCUMENT_MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran dokumen maksimal 5 MB." },
        { status: 400 },
      );
    }

    const bytes = new Uint8Array(await entry.arrayBuffer());
    const result = await uploadOrganizerDocument(
      user.id,
      docType,
      { type: entry.type, size: entry.size, bytes },
      { ip },
    );

    if (!result.ok) {
      return NextResponse.json(
        { error: result.message },
        { status: result.statusCode },
      );
    }

    return NextResponse.json({ document: result.document }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("[organizer/documents] Gagal mengunggah dokumen", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengunggah dokumen." },
      { status: 500 },
    );
  }
}
