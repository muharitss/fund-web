import { describe, expect, it } from "vitest";
import {
  formatFileSize,
  matchesAccept,
  validateSelectedFiles,
  type FileLike,
} from "@/components/ui/file-dropzone-utils";

function makeFile(
  name: string,
  type: string,
  sizeBytes: number,
  lastModified = 1000,
): FileLike {
  return { name, type, size: sizeBytes, lastModified };
}

describe("formatFileSize", () => {
  it("formats zero, KB, and MB values", () => {
    expect(formatFileSize(0)).toBe("0 KB");
    expect(formatFileSize(512)).toBe("1 KB");
    expect(formatFileSize(256_000)).toBe("250 KB");
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe("1,5 MB");
  });
});

describe("matchesAccept", () => {
  it("matches exact MIME types, wildcards, and extensions", () => {
    const accept = "application/pdf,image/jpeg,.webp";
    expect(matchesAccept({ name: "ktp.pdf", type: "application/pdf" }, accept)).toBe(true);
    expect(matchesAccept({ name: "foto.jpg", type: "image/jpeg" }, accept)).toBe(true);
    expect(matchesAccept({ name: "foto.WEBP", type: "" }, accept)).toBe(true);
    expect(matchesAccept({ name: "foto.png", type: "image/png" }, "image/*")).toBe(true);
    expect(matchesAccept({ name: "script.exe", type: "application/octet-stream" }, accept)).toBe(false);
    expect(matchesAccept({ name: "ktp.png", type: "" }, "application/pdf,image/png")).toBe(true);
    expect(matchesAccept({ name: "scan.pdf", type: "application/octet-stream" }, "application/pdf,image/png")).toBe(true);
    expect(matchesAccept({ name: "foto.jpg", type: "image/jpg" }, "image/jpeg")).toBe(true);
  });
});

describe("validateSelectedFiles", () => {
  it("validates single file format and size while preserving previous selection on error", () => {
    const prev = [makeFile("ktp.pdf", "application/pdf", 1024)];

    const badFormat = validateSelectedFiles(
      [makeFile("notes.txt", "text/plain", 500)],
      { accept: "application/pdf,image/jpeg", maxSizeMb: 5, existing: prev },
    );
    expect(badFormat.error).toBe("Format berkas tidak didukung.");
    expect(badFormat.files).toEqual(prev);

    const tooLarge = validateSelectedFiles(
      [makeFile("big.pdf", "application/pdf", 6 * 1024 * 1024)],
      { accept: "application/pdf,image/jpeg", maxSizeMb: 5, existing: prev },
    );
    expect(tooLarge.error).toBe("Ukuran berkas melebihi batas maksimal 5 MB.");
    expect(tooLarge.files).toEqual(prev);

    const ok = validateSelectedFiles(
      [makeFile("baru.jpg", "image/jpeg", 200_000)],
      { accept: "application/pdf,image/jpeg", maxSizeMb: 5, existing: prev },
    );
    expect(ok.error).toBeNull();
    expect(ok.files).toHaveLength(1);
    expect(ok.files[0]?.name).toBe("baru.jpg");
  });

  it("merges, deduplicates, and enforces maxFiles in multiple mode", () => {
    const f1 = makeFile("1.jpg", "image/jpeg", 1000, 1);
    const f2 = makeFile("2.jpg", "image/jpeg", 1000, 2);
    const f3 = makeFile("3.jpg", "image/jpeg", 1000, 3);

    const res = validateSelectedFiles([f1, f2, f3], {
      accept: "image/jpeg,image/png",
      maxSizeMb: 3,
      multiple: true,
      maxFiles: 2,
      existing: [f1],
    });

    expect(res.files.map((f) => f.name)).toEqual(["1.jpg", "2.jpg"]);
    expect(res.error).toBe("Maksimal 2 berkas dapat dipilih.");
  });
});
