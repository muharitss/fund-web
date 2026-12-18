export type FileLike = Pick<File, "name" | "type" | "size" | "lastModified">;

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export function matchesAccept(
  file: Pick<FileLike, "name" | "type">,
  accept?: string,
): boolean {
  if (!accept || !accept.trim()) return true;
  const tokens = accept
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const fileName = file.name.toLowerCase();
  const fileType = file.type.toLowerCase();

  return tokens.some((token) => {
    if (token.startsWith(".")) {
      return fileName.endsWith(token);
    }
    if (token.endsWith("/*")) {
      return fileType.startsWith(token.slice(0, -1));
    }
    return fileType === token;
  });
}

export interface ValidateSelectedFilesOptions<T extends FileLike> {
  accept?: string;
  maxSizeMb: number;
  multiple?: boolean;
  maxFiles?: number;
  existing?: T[];
}

export function validateSelectedFiles<T extends FileLike>(
  incoming: T[],
  options: ValidateSelectedFilesOptions<T>,
): { files: T[]; error: string | null } {
  const existing = options.existing ?? [];
  const maxBytes = options.maxSizeMb * 1024 * 1024;

  if (!options.multiple) {
    const file = incoming[0];
    if (!file) {
      return { files: existing, error: null };
    }
    if (!matchesAccept(file, options.accept)) {
      return { files: existing, error: "Format berkas tidak didukung." };
    }
    if (file.size > maxBytes) {
      return {
        files: existing,
        error: `Ukuran berkas melebihi batas maksimal ${options.maxSizeMb} MB.`,
      };
    }
    return { files: [file], error: null };
  }

  const seen = new Set(
    existing.map((f) => `${f.name}:${f.size}:${f.lastModified}`),
  );
  const merged = [...existing];
  let error: string | null = null;

  for (const file of incoming) {
    if (!matchesAccept(file, options.accept)) {
      error ??= "Format berkas tidak didukung.";
      continue;
    }
    if (file.size > maxBytes) {
      error ??= `Ukuran berkas melebihi batas maksimal ${options.maxSizeMb} MB.`;
      continue;
    }
    const key = `${file.name}:${file.size}:${file.lastModified}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(file);
    }
  }

  if (options.maxFiles && merged.length > options.maxFiles) {
    return {
      files: merged.slice(0, options.maxFiles),
      error: `Maksimal ${options.maxFiles} berkas dapat dipilih.`,
    };
  }

  return { files: merged, error };
}
