import { randomInt } from "node:crypto";

const SLUG_SUFFIX_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

export function slugifyTitle(title: string): string {
  const normalized = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return (normalized || "program").slice(0, 96).replace(/-+$/g, "") || "program";
}

function defaultRandomSuffix(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += SLUG_SUFFIX_ALPHABET[randomInt(SLUG_SUFFIX_ALPHABET.length)];
  }
  return out;
}

export async function generateUniqueSlug(
  title: string,
  existsFn: (slug: string) => Promise<boolean>,
  randomSuffixFn: () => string = () => defaultRandomSuffix(6),
): Promise<string> {
  const base = slugifyTitle(title);
  if (!(await existsFn(base))) {
    return base;
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `${base}-${randomSuffixFn()}`;
    if (!(await existsFn(candidate))) {
      return candidate;
    }
  }

  return `${base}-${Date.now().toString(36)}`;
}
