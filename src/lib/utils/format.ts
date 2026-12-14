export type MoneyInput = number | string | { toString(): string };

/** Format nominal Rupiah tanpa pembulatan float yang merusak presisi integer. */
export function formatRupiah(value: MoneyInput): string {
  const raw = typeof value === "number" ? String(value) : value.toString();
  const trimmed = raw.trim();
  if (!trimmed || Number.isNaN(Number(trimmed))) {
    return "Rp 0";
  }

  const isNegative = trimmed.startsWith("-");
  const unsigned = isNegative ? trimmed.slice(1) : trimmed;
  const [intPart = "0"] = unsigned.split(".");
  const normalizedInt = intPart.replace(/^0+(?=\d)/, "") || "0";
  const formatted = normalizedInt.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  return `${isNegative ? "-" : ""}Rp ${formatted}`;
}

export type DateFormatPattern = "short" | "long" | "datetime";

const DATE_OPTIONS: Record<DateFormatPattern, Intl.DateTimeFormatOptions> = {
  short: {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  },
  long: {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  },
  datetime: {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  },
};

function toValidDate(input: Date | string | number): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(
  date: Date | string | number,
  pattern: DateFormatPattern = "long",
): string {
  const parsed = toValidDate(date);
  if (!parsed) return "-";

  const formatted = new Intl.DateTimeFormat("id-ID", DATE_OPTIONS[pattern]).format(
    parsed,
  );
  return pattern === "datetime" ? `${formatted} WIB` : formatted;
}

export function formatRelativeTime(
  date: Date | string | number,
  now: Date = new Date(),
): string {
  const parsed = toValidDate(date);
  if (!parsed) return "-";

  const diffSeconds = Math.floor((now.getTime() - parsed.getTime()) / 1000);
  if (diffSeconds < 60) return "Baru saja";

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} hari lalu`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} bulan lalu`;

  const diffYears = Math.floor(diffMonths / 12);
  return `${diffYears} tahun lalu`;
}

export function formatJakartaDateInput(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function parseJakartaDateBoundary(
  value: string,
  boundary: "start" | "end",
): Date {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const time = boundary === "start" ? "00:00:00.000" : "23:59:59.999";
    return new Date(`${trimmed}T${time}+07:00`);
  }
  return new Date(trimmed);
}
