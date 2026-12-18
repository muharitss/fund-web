import "server-only";
import {
  getCloudinaryConfig,
  isCloudinaryConfigured,
  signCloudinaryParams,
  type CloudinaryConfig,
} from "./client";

export { isCloudinaryConfigured };

export const AVATAR_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AvatarMimeType = (typeof AVATAR_ALLOWED_MIME_TYPES)[number];

export const AVATAR_MAX_SIZE_BYTES = 2 * 1024 * 1024;

export const DOCUMENT_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type DocumentMimeType = (typeof DOCUMENT_ALLOWED_MIME_TYPES)[number];

export const DOCUMENT_MAX_SIZE_BYTES = 5 * 1024 * 1024;

export function detectPdfMagicBytes(bytes: Uint8Array): boolean {
  // %PDF-
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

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

export function normalizeDeclaredMimeType(rawType: string): string {
  const base = rawType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base === "image/jpg" || base === "image/pjpeg") return "image/jpeg";
  if (base === "image/x-png") return "image/png";
  return base;
}

function isGenericMimeType(normalized: string): boolean {
  return normalized === "" || normalized === "application/octet-stream";
}

export type ImageValidationResult =
  | { ok: true; mimeType: AvatarMimeType }
  | { ok: false; message: string };

export function validateImageFile(
  file: { type: string; size: number; bytes: Uint8Array },
  maxSizeBytes: number,
  label = "foto",
): ImageValidationResult {
  if (file.size <= 0 || file.bytes.length === 0) {
    return { ok: false, message: `Berkas ${label} tidak boleh kosong.` };
  }
  if (file.size > maxSizeBytes || file.bytes.length > maxSizeBytes) {
    const maxMb = Math.round((maxSizeBytes / (1024 * 1024)) * 10) / 10;
    return { ok: false, message: `Ukuran ${label} maksimal ${maxMb} MB.` };
  }

  const normalizedType = normalizeDeclaredMimeType(file.type);
  if (
    !isGenericMimeType(normalizedType) &&
    !AVATAR_ALLOWED_MIME_TYPES.includes(normalizedType as AvatarMimeType)
  ) {
    return {
      ok: false,
      message: `Format ${label} harus JPEG, PNG, atau WebP.`,
    };
  }

  const detected = detectImageMimeType(file.bytes);
  if (!detected) {
    return {
      ok: false,
      message: "Isi berkas bukan gambar JPEG, PNG, atau WebP yang valid.",
    };
  }

  return { ok: true, mimeType: detected };
}

export function validateAvatarFile(file: {
  type: string;
  size: number;
  bytes: Uint8Array;
}): ImageValidationResult {
  return validateImageFile(file, AVATAR_MAX_SIZE_BYTES, "foto");
}

export type DocumentValidationResult =
  | { ok: true; mimeType: DocumentMimeType }
  | { ok: false; message: string };

export function validateDocumentFile(file: {
  type: string;
  size: number;
  bytes: Uint8Array;
}): DocumentValidationResult {
  if (file.size <= 0 || file.bytes.length === 0) {
    return { ok: false, message: "Berkas dokumen tidak boleh kosong." };
  }
  if (
    file.size > DOCUMENT_MAX_SIZE_BYTES ||
    file.bytes.length > DOCUMENT_MAX_SIZE_BYTES
  ) {
    return { ok: false, message: "Ukuran dokumen maksimal 5 MB." };
  }

  const normalizedType = normalizeDeclaredMimeType(file.type);
  if (
    !isGenericMimeType(normalizedType) &&
    !DOCUMENT_ALLOWED_MIME_TYPES.includes(normalizedType as DocumentMimeType)
  ) {
    return {
      ok: false,
      message: "Format dokumen harus PDF, JPEG, PNG, atau WebP.",
    };
  }

  if (normalizedType === "application/pdf") {
    if (!detectPdfMagicBytes(file.bytes)) {
      return {
        ok: false,
        message: "Isi berkas tidak sesuai dengan format PDF yang valid.",
      };
    }
    return { ok: true, mimeType: "application/pdf" };
  }

  if (isGenericMimeType(normalizedType) && detectPdfMagicBytes(file.bytes)) {
    return { ok: true, mimeType: "application/pdf" };
  }

  const detected = detectImageMimeType(file.bytes);
  if (!detected) {
    return {
      ok: false,
      message: "Isi berkas bukan gambar JPEG, PNG, atau WebP yang valid.",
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
    console.error("[cloudinary] Upload gagal", {
      status: response.status,
      resourceType: "image",
    });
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

export interface CloudinaryPrivateUploadResult {
  publicId: string;
  resourceType: "image" | "raw";
}

export async function uploadPrivateDocumentToCloudinary(
  input: {
    bytes: Uint8Array;
    mimeType: DocumentMimeType;
    folder: string;
  },
  deps: CloudinaryUploadDeps = {},
): Promise<CloudinaryPrivateUploadResult> {
  const config =
    deps.config !== undefined ? deps.config : getCloudinaryConfig();
  if (!config) {
    throw new Error("Layanan penyimpanan dokumen belum dikonfigurasi.");
  }

  const resourceType: "image" | "raw" =
    input.mimeType === "application/pdf" ? "raw" : "image";
  const fetchFn = deps.fetchFn ?? fetch;
  const timestamp = Math.floor((deps.nowSeconds ?? (() => Date.now() / 1000))());
  const paramsToSign = {
    folder: input.folder,
    timestamp,
    type: "authenticated",
  };
  const signature = signCloudinaryParams(paramsToSign, config.apiSecret);

  const formData = new FormData();
  const copy = new Uint8Array(input.bytes.byteLength);
  copy.set(input.bytes);
  formData.append("file", new Blob([copy.buffer], { type: input.mimeType }));
  formData.append("api_key", config.apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", input.folder);
  formData.append("type", "authenticated");
  formData.append("signature", signature);

  const response = await fetchFn(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${resourceType}/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  if (!response.ok) {
    console.error("[cloudinary] Upload gagal", {
      status: response.status,
      resourceType,
    });
    throw new Error("Gagal mengunggah dokumen privat ke layanan penyimpanan.");
  }

  const body = (await response.json()) as { public_id?: unknown };
  if (typeof body.public_id !== "string" || !body.public_id) {
    throw new Error("Respons unggahan dokumen tidak valid.");
  }

  return {
    publicId: body.public_id,
    resourceType,
  };
}

export function generateSignedPrivateDocumentUrl(
  input: {
    publicId: string;
    resourceType: "image" | "raw";
    expiresInSeconds?: number;
  },
  deps: Pick<CloudinaryUploadDeps, "config" | "nowSeconds"> = {},
): string {
  const config =
    deps.config !== undefined ? deps.config : getCloudinaryConfig();
  if (!config) {
    throw new Error("Layanan penyimpanan dokumen belum dikonfigurasi.");
  }

  const ttl = Math.min(Math.max(input.expiresInSeconds ?? 120, 30), 300);
  const nowSec = Math.floor((deps.nowSeconds ?? (() => Date.now() / 1000))());
  const expiresAt = nowSec + ttl;
  const paramsToSign = {
    expires_at: expiresAt,
    public_id: input.publicId,
    timestamp: nowSec,
    type: "authenticated",
  };
  const signature = signCloudinaryParams(paramsToSign, config.apiSecret);

  const query = new URLSearchParams({
    public_id: input.publicId,
    type: "authenticated",
    expires_at: String(expiresAt),
    timestamp: String(nowSec),
    api_key: config.apiKey,
    signature,
  });

  return `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${input.resourceType}/download?${query.toString()}`;
}

export async function deleteCloudinaryAsset(
  publicId: string,
  deps: CloudinaryUploadDeps & {
    resourceType?: "image" | "raw";
    deliveryType?: "upload" | "authenticated";
  } = {},
): Promise<void> {
  const config =
    deps.config !== undefined ? deps.config : getCloudinaryConfig();
  if (!config || !publicId.trim()) return;

  const resourceType = deps.resourceType ?? "image";
  const deliveryType = deps.deliveryType ?? "upload";
  const fetchFn = deps.fetchFn ?? fetch;
  const timestamp = Math.floor((deps.nowSeconds ?? (() => Date.now() / 1000))());
  const paramsToSign: Record<string, string | number> =
    deliveryType === "authenticated"
      ? { public_id: publicId, timestamp, type: "authenticated" }
      : { public_id: publicId, timestamp };
  const signature = signCloudinaryParams(paramsToSign, config.apiSecret);

  const formData = new FormData();
  formData.append("public_id", publicId);
  formData.append("api_key", config.apiKey);
  formData.append("timestamp", String(timestamp));
  if (deliveryType === "authenticated") {
    formData.append("type", "authenticated");
  }
  formData.append("signature", signature);

  await fetchFn(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${resourceType}/destroy`,
    {
      method: "POST",
      body: formData,
    },
  );
}
