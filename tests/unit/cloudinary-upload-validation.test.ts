import { describe, expect, it } from "vitest";
import {
  validateAvatarFile,
  validateDocumentFile,
} from "@/lib/cloudinary/upload";

const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

describe("validateDocumentFile & validateAvatarFile (magic-bytes-first)", () => {
  it("accepts a .png file whose binary payload is valid JPEG or WebP", () => {
    const jpegInPng = validateDocumentFile({
      type: "image/png",
      size: JPEG_BYTES.length,
      bytes: JPEG_BYTES,
    });
    expect(jpegInPng).toEqual({ ok: true, mimeType: "image/jpeg" });

    const webpInPng = validateDocumentFile({
      type: "image/png",
      size: WEBP_BYTES.length,
      bytes: WEBP_BYTES,
    });
    expect(webpInPng).toEqual({ ok: true, mimeType: "image/webp" });

    const avatarJpegInPng = validateAvatarFile({
      type: "image/png",
      size: JPEG_BYTES.length,
      bytes: JPEG_BYTES,
    });
    expect(avatarJpegInPng).toEqual({ ok: true, mimeType: "image/jpeg" });
  });

  it("accepts PNG and PDF with empty, octet-stream, or alias MIME when magic bytes match", () => {
    for (const mime of ["", "application/octet-stream", "image/x-png"]) {
      const res = validateDocumentFile({
        type: mime,
        size: PNG_BYTES.length,
        bytes: PNG_BYTES,
      });
      expect(res).toEqual({ ok: true, mimeType: "image/png" });
    }

    for (const mime of ["", "application/octet-stream"]) {
      const res = validateDocumentFile({
        type: mime,
        size: PDF_BYTES.length,
        bytes: PDF_BYTES,
      });
      expect(res).toEqual({ ok: true, mimeType: "application/pdf" });
    }
  });

  it("rejects cross-category spoofs, unsupported binary payloads, and dangerous MIME types", () => {
    expect(
      validateDocumentFile({
        type: "image/png",
        size: PDF_BYTES.length,
        bytes: PDF_BYTES,
      }).ok,
    ).toBe(false);

    expect(
      validateDocumentFile({
        type: "application/pdf",
        size: PNG_BYTES.length,
        bytes: PNG_BYTES,
      }).ok,
    ).toBe(false);

    const fakeHeic = new TextEncoder().encode("0000ftypheic0000");
    expect(
      validateDocumentFile({
        type: "image/png",
        size: fakeHeic.length,
        bytes: fakeHeic,
      }).ok,
    ).toBe(false);

    expect(
      validateDocumentFile({
        type: "application/x-msdownload",
        size: PNG_BYTES.length,
        bytes: PNG_BYTES,
      }).ok,
    ).toBe(false);
  });
});
