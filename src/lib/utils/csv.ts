/** Escape sel CSV sekaligus menetralisir CSV formula injection (`=`, `+`, `-`, `@`, tab, CR). */
export function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const str = raw === null || raw === undefined ? "" : String(raw);
  const safePrefix = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safePrefix.replace(/"/g, '""')}"`;
}

export function buildCsv(
  headers: ReadonlyArray<string>,
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): string {
  const lines = [
    headers.map((h) => escapeCsvCell(h)).join(","),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(",")),
  ];
  return lines.join("\n");
}
