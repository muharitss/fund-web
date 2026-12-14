/** Ekstrak daftar kolom target dari error pelanggaran unique constraint Prisma (P2002). */
export function getUniqueViolationTarget(error: unknown): string[] {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002" &&
    "meta" in error
  ) {
    const meta = (error as { meta?: { target?: unknown } }).meta;
    if (Array.isArray(meta?.target)) {
      return meta.target.map((item) => String(item));
    }
  }
  return [];
}
