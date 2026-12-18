import { NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAdminPermission,
  UnauthorizedError,
} from "@/lib/auth/guards";
import { isAllowedRequestOrigin } from "@/lib/security/origin";
import { CLOUDINARY_FOLDERS } from "@/lib/cloudinary/folders";
import {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  validateImageFile,
} from "@/lib/cloudinary/upload";

const LOGO_MAX_BYTES = 1 * 1024 * 1024;

export async function POST(request: Request) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  try {
    await requireAdminPermission("SETTINGS_MANAGE");

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: "Cloudinary belum dikonfigurasi. Gunakan input URL logo." },
        { status: 503 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Berkas logo wajib dipilih." }, { status: 400 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "Berkas logo lembaga tidak boleh kosong." }, { status: 400 });
    }
    if (file.size > LOGO_MAX_BYTES) {
      return NextResponse.json({ error: "Ukuran logo lembaga maksimal 1 MB." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = validateImageFile(
      { type: file.type, size: file.size, bytes },
      LOGO_MAX_BYTES,
      "logo lembaga",
    );
    if (!validation.ok) {
      return NextResponse.json({ error: validation.message }, { status: 400 });
    }

    const uploaded = await uploadImageToCloudinary({
      bytes,
      mimeType: validation.mimeType,
      folder: CLOUDINARY_FOLDERS.branding,
    });

    return NextResponse.json({
      secureUrl: uploaded.secureUrl,
      publicId: uploaded.publicId,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Gagal mengunggah logo lembaga." },
      { status: 500 },
    );
  }
}
