export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  increment(key: string, windowMs: number, max: number): RateLimitResult;
  reset(key: string): void;
}

interface Entry {
  count: number;
  expiresAt: number;
}

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly entries = new Map<string, Entry>();
  private writeCount = 0;

  constructor(private readonly maxEntries = 10_000) {}

  get size(): number {
    return this.entries.size;
  }

  private prune(now: number): void {
    for (const [k, entry] of this.entries) {
      if (entry.expiresAt <= now) {
        this.entries.delete(k);
      }
    }
    while (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      this.entries.delete(oldestKey);
    }
  }

  increment(key: string, windowMs: number, max: number): RateLimitResult {
    const now = Date.now();
    this.writeCount += 1;
    if (this.entries.size >= this.maxEntries || this.writeCount % 256 === 0) {
      this.prune(now);
    }

    const existing = this.entries.get(key);

    if (!existing || existing.expiresAt <= now) {
      this.entries.set(key, { count: 1, expiresAt: now + windowMs });
      return {
        allowed: true,
        remaining: Math.max(0, max - 1),
        retryAfterSeconds: Math.ceil(windowMs / 1000),
      };
    }

    existing.count += 1;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.expiresAt - now) / 1000),
    );

    if (existing.count > max) {
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    return {
      allowed: true,
      remaining: Math.max(0, max - existing.count),
      retryAfterSeconds,
    };
  }

  reset(key: string): void {
    this.entries.delete(key);
  }
}

// shortcut: in-memory store untuk development single-instance; ganti ke Redis di production multi-instance.
export const defaultRateLimitStore: RateLimitStore = new MemoryRateLimitStore();

function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getLoginRateLimitKey(ip: string, email: string): string {
  return `login:${ip.trim()}:${email.trim().toLowerCase()}`;
}

export function checkLoginRateLimit(
  ip: string,
  email: string,
  store: RateLimitStore = defaultRateLimitStore,
): RateLimitResult {
  const max = readPositiveInt(process.env.RATE_LIMIT_LOGIN_MAX, 5);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_LOGIN_WINDOW_MS,
    15 * 60 * 1000,
  );
  return store.increment(getLoginRateLimitKey(ip, email), windowMs, max);
}

export function resetLoginRateLimit(
  ip: string,
  email: string,
  store: RateLimitStore = defaultRateLimitStore,
): void {
  store.reset(getLoginRateLimitKey(ip, email));
}

export function checkRegisterRateLimit(
  ip: string,
  store: RateLimitStore = defaultRateLimitStore,
): RateLimitResult {
  const max = readPositiveInt(process.env.RATE_LIMIT_REGISTER_MAX, 3);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_REGISTER_WINDOW_MS,
    60 * 60 * 1000,
  );
  return store.increment(`register:${ip.trim()}`, windowMs, max);
}

export interface ExtractClientIpOptions {
  trustProxyHeaders?: boolean;
}

/**
 * Ambil IP klien dari header proxy. Di production, hanya percaya header forwarding
 * jika TRUST_PROXY_HEADERS="true" (atau opsi eksplisit) agar spoof X-Forwarded-For ditolak.
 */
export function extractClientIp(
  headers: Pick<Headers, "get">,
  options: ExtractClientIpOptions = {},
): string {
  const trustProxy =
    options.trustProxyHeaders ??
    (process.env.TRUST_PROXY_HEADERS === "true" ||
      process.env.NODE_ENV !== "production");

  if (!trustProxy) {
    return (
      headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown"
    );
  }

  const trustedSingle =
    headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("cf-connecting-ip")?.trim() ||
    headers.get("x-real-ip")?.trim();
  if (trustedSingle) return trustedSingle;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "unknown";
}

export function checkDonationCreateRateLimit(
  ip: string,
  store: RateLimitStore = defaultRateLimitStore,
): RateLimitResult {
  const max = readPositiveInt(process.env.RATE_LIMIT_DONATION_MAX, 10);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_DONATION_WINDOW_MS,
    10 * 60 * 1000,
  );
  return store.increment(`donation:${ip.trim()}`, windowMs, max);
}

export function checkZakatCreateRateLimit(
  ip: string,
  store: RateLimitStore = defaultRateLimitStore,
): RateLimitResult {
  const max = readPositiveInt(process.env.RATE_LIMIT_ZAKAT_MAX, 10);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_ZAKAT_WINDOW_MS,
    10 * 60 * 1000,
  );
  return store.increment(`zakat:${ip.trim()}`, windowMs, max);
}

export function checkReconcileRateLimit(
  ip: string,
  orderId: string,
  store: RateLimitStore = defaultRateLimitStore,
): RateLimitResult {
  return store.increment(
    `reconcile:${ip.trim()}:${orderId.trim()}`,
    2 * 60 * 1000,
    6,
  );
}

export function checkChangePasswordRateLimit(
  userId: string,
  ip: string,
  store: RateLimitStore = defaultRateLimitStore,
): RateLimitResult {
  return store.increment(
    `change-pw:${userId.trim()}:${ip.trim()}`,
    15 * 60 * 1000,
    5,
  );
}

export function checkSnapCreateRateLimit(
  ip: string,
  store: RateLimitStore = defaultRateLimitStore,
): RateLimitResult {
  return store.increment(`snap:${ip.trim()}`, 10 * 60 * 1000, 20);
}
