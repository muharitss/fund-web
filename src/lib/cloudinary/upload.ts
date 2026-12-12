import "server-only";
import {
  getCloudinaryConfig,
  signCloudinaryParams,
  type CloudinaryConfig,
} from "./client";

export const AVATAR_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AvatarMimeType = (typeof AVATAR_ALLOWED_MIME_TYPES)[number];

export const AVATAR_MAX_SIZE_BYTES = 2 * 1024 * 1024;

export function detectImageMimeType(bytes: Uint8Array): AvatarMimeType | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export type AvatarValidationResult =
  | { ok: true; mimeType: AvatarMimeType }
  | { ok: false; message: string };

export function validateAvatarFile(file: {
  type: string;
  size: number;
  bytes: Uint8Array;
}): AvatarValidationResult {
  if (file.size <= 0 || file.bytes.length === 0) {
    return { ok: false, message: "Berkas foto tidak boleh kosong." };
  }
  if (
    file.size > AVATAR_MAX_SIZE_BYTES ||
    file.bytes.length > AVATAR_MAX_SIZE_BYTES
  ) {
    return { ok: false, message: "Ukuran foto maksimal 2 MB." };
  }

  const normalizedType = file.type.trim().toLowerCase();
  if (
    !AVATAR_ALLOWED_MIME_TYPES.includes(normalizedType as AvatarMimeType)
  ) {
    return {
      ok: false,
      message: "Format foto harus JPEG, PNG, atau WebP.",
    };
  }

  const detected = detectImageMimeType(file.bytes);
  if (!detected || detected !== normalizedType) {
    return {
      ok: false,
      message: "Isi berkas tidak sesuai dengan format gambar yang diizinkan.",
    };
  }

  return { ok: true, mimeType: detected };
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
}

export interface CloudinaryUploadDeps {
  config?: CloudinaryConfig | null;
  fetchFn?: typeof fetch;
  nowSeconds?: () => number;
}

export async function uploadImageToCloudinary(
  input: {
    bytes: Uint8Array;
    mimeType: string;
    folder: string;
  },
  deps: CloudinaryUploadDeps = {},
): Promise<CloudinaryUploadResult> {
  const config =
    deps.config !== undefined ? deps.config : getCloudinaryConfig();
  if (!config) {
    throw new Error("Layanan penyimpanan gambar belum dikonfigurasi.");
  }

  const fetchFn = deps.fetchFn ?? fetch;
  const timestamp = Math.floor((deps.nowSeconds ?? (() => Date.now() / 1000))());
  const paramsToSign = {
    folder: input.folder,
    timestamp,
  };
  const signature = signCloudinaryParams(paramsToSign, config.apiSecret);

  const formData = new FormData();
  const copy = new Uint8Array(input.bytes.byteLength);
  copy.set(input.bytes);
  formData.append("file", new Blob([copy.buffer], { type: input.mimeType }));
  formData.append("api_key", config.apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", input.folder);
  formData.append("signature", signature);

  const response = await fetchFn(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  if (!response.ok) {
    throw new Error("Gagal mengunggah gambar ke layanan penyimpanan.");
  }

  const body = (await response.json()) as {
    secure_url?: unknown;
    public_id?: unknown;
  };
  if (
    typeof body.secure_url !== "string" ||
    typeof body.public_id !== "string"
  ) {
    throw new Error("Respons unggahan gambar tidak valid.");
  }

  return {
    secureUrl: body.secure_url,
    publicId: body.public_id,
  };
}

export async function deleteCloudinaryAsset(
  publicId: string,
  deps: CloudinaryUploadDeps = {},
): Promise<void> {
  const config =
    deps.config !== undefined ? deps.config : getCloudinaryConfig();
  if (!config || !publicId.trim()) return;

  const fetchFn = deps.fetchFn ?? fetch;
  const timestamp = Math.floor((deps.nowSeconds ?? (() => Date.now() / 1000))());
  const signature = signCloudinaryParams(
    { public_id: publicId, timestamp },
    config.apiSecret,
  );

  const formData = new FormData();
  formData.append("public_id", publicId);
  formData.append("api_key", config.apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);

  await fetchFn(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/destroy`,
    {
      method: "POST",
      body: formData,
    },
  );
}
