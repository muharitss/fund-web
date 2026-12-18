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

const ARTICLE_COVER_MAX_BYTES = 3 * 1024 * 1024;

export async function POST(request: Request) {
  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Origin permintaan tidak diizinkan." },
      { status: 403 },
    );
  }

  try {
    await requireAdminPermission("MODERATOR_MANAGE");

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: "Cloudinary belum dikonfigurasi. Gunakan input URL gambar sampul." },
        { status: 503 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Berkas sampul wajib dipilih." },
        { status: 400 },
      );
    }
    if (file.size === 0) {
      return NextResponse.json(
        { error: "Berkas gambar sampul tidak boleh kosong." },
        { status: 400 },
      );
    }
    if (file.size > ARTICLE_COVER_MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran gambar sampul maksimal 3 MB." },
        { status: 400 },
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = validateImageFile(
      { type: file.type, size: file.size, bytes },
      ARTICLE_COVER_MAX_BYTES,
      "gambar sampul",
    );
    if (!validation.ok) {
      return NextResponse.json({ error: validation.message }, { status: 400 });
    }

    const uploaded = await uploadImageToCloudinary({
      bytes,
      mimeType: validation.mimeType,
      folder: CLOUDINARY_FOLDERS.articles,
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
      { error: "Gagal mengunggah gambar sampul artikel." },
      { status: 500 },
    );
  }
}
