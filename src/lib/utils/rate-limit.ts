import { UpstashRedisRateLimitStore } from "./rate-limit-redis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  increment(key: string, windowMs: number, max: number): RateLimitResult;
  peek?(key: string, windowMs: number, max: number): RateLimitResult;
  reset(key: string): void;
}

export interface AsyncRateLimitStore {
  increment(key: string, windowMs: number, max: number): Promise<RateLimitResult>;
  peek?(key: string, windowMs: number, max: number): Promise<RateLimitResult>;
  reset(key: string): Promise<void>;
}

export type AnyRateLimitStore = RateLimitStore | AsyncRateLimitStore;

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
    if (this.entries.size >= this.maxEntries) {
      // Hapus entri satu-hit (mis. probing acak) lebih dulu agar lockout aktif tidak mudah tergusur.
      for (const [k, entry] of this.entries) {
        if (entry.count <= 1) {
          this.entries.delete(k);
          if (this.entries.size < this.maxEntries) break;
        }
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

  peek(key: string, _windowMs: number, max: number): RateLimitResult {
    const now = Date.now();
    const existing = this.entries.get(key);
    if (!existing || existing.expiresAt <= now) {
      return {
        allowed: true,
        remaining: max,
        retryAfterSeconds: 0,
      };
    }

    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.expiresAt - now) / 1000),
    );
    return {
      allowed: existing.count < max,
      remaining: Math.max(0, max - existing.count),
      retryAfterSeconds,
    };
  }

  reset(key: string): void {
    this.entries.delete(key);
  }
}

export const defaultRateLimitStore: RateLimitStore = new MemoryRateLimitStore();

export const authMemoryRateLimitStore: RateLimitStore = defaultRateLimitStore;

let cachedRedisStore: {
  url: string;
  token: string;
  store: UpstashRedisRateLimitStore;
} | null = null;

export function getDefaultRateLimitStore(): AnyRateLimitStore {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) {
    return defaultRateLimitStore;
  }

  if (
    !cachedRedisStore ||
    cachedRedisStore.url !== url ||
    cachedRedisStore.token !== token
  ) {
    cachedRedisStore = {
      url,
      token,
      store: new UpstashRedisRateLimitStore({
        url,
        token,
        fallback: defaultRateLimitStore,
      }),
    };
  }

  return cachedRedisStore.store;
}

export function getDefaultAuthRateLimitStore(): AnyRateLimitStore {
  return getDefaultRateLimitStore();
}

export function buildRateLimitExceededHeaders(
  retryAfterSeconds: number,
): Record<string, string> {
  return {
    "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))),
    "X-RateLimit-Remaining": "0",
  };
}

function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getLoginIpRateLimitKey(ip: string): string {
  return `login-ip:${ip.trim()}`;
}

export async function checkLoginIpRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultAuthRateLimitStore(),
): Promise<RateLimitResult> {
  const max = readPositiveInt(process.env.RATE_LIMIT_LOGIN_IP_MAX, 25);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_LOGIN_WINDOW_MS,
    15 * 60 * 1000,
  );
  return store.increment(getLoginIpRateLimitKey(ip), windowMs, max);
}

export async function isLoginIpRateLimited(
  ip: string,
  store: AnyRateLimitStore = getDefaultAuthRateLimitStore(),
): Promise<RateLimitResult | null> {
  if (!store.peek) {
    return null;
  }
  const max = readPositiveInt(process.env.RATE_LIMIT_LOGIN_IP_MAX, 25);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_LOGIN_WINDOW_MS,
    15 * 60 * 1000,
  );
  return store.peek(getLoginIpRateLimitKey(ip), windowMs, max);
}

export function getLoginRateLimitKey(ip: string, email: string): string {
  return `login:${ip.trim()}:${email.trim().toLowerCase()}`;
}

export async function checkLoginRateLimit(
  ip: string,
  email: string,
  store: AnyRateLimitStore = getDefaultAuthRateLimitStore(),
): Promise<RateLimitResult> {
  const max = readPositiveInt(process.env.RATE_LIMIT_LOGIN_MAX, 5);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_LOGIN_WINDOW_MS,
    15 * 60 * 1000,
  );
  return store.increment(getLoginRateLimitKey(ip, email), windowMs, max);
}

export async function resetLoginRateLimit(
  ip: string,
  email: string,
  store: AnyRateLimitStore = getDefaultAuthRateLimitStore(),
): Promise<void> {
  await store.reset(getLoginRateLimitKey(ip, email));
}

export async function checkRegisterRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultAuthRateLimitStore(),
): Promise<RateLimitResult> {
  const max = readPositiveInt(process.env.RATE_LIMIT_REGISTER_MAX, 3);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_REGISTER_WINDOW_MS,
    60 * 60 * 1000,
  );
  return store.increment(`register:${ip.trim()}`, windowMs, max);
}

export interface ExtractClientIpOptions {
  trustProxyHeaders?: boolean;
  isVercel?: boolean;
}

/**
 * Ambil IP klien dari header proxy. Header Vercel hanya dipercaya saat berjalan di Vercel;
 * di luar Vercel, header forwarding ditolak kecuali TRUST_PROXY_HEADERS="true" (atau opsi eksplisit).
 */
export function extractClientIp(
  headers: Pick<Headers, "get">,
  options: ExtractClientIpOptions = {},
): string {
  const isVercel = options.isVercel ?? process.env.VERCEL === "1";
  if (isVercel) {
    const vercelIp = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
    if (vercelIp) return vercelIp;
  }

  const trustProxy =
    options.trustProxyHeaders ??
    (process.env.TRUST_PROXY_HEADERS === "true" ||
      process.env.NODE_ENV !== "production");

  if (!trustProxy) {
    return "unknown";
  }

  const trustedSingle =
    headers.get("cf-connecting-ip")?.trim() ||
    headers.get("x-real-ip")?.trim();
  if (trustedSingle) return trustedSingle;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const rightmost = hops[hops.length - 1];
    if (rightmost) return rightmost;
  }
  return "unknown";
}

export async function checkDonationCreateRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  const max = readPositiveInt(process.env.RATE_LIMIT_DONATION_MAX, 10);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_DONATION_WINDOW_MS,
    10 * 60 * 1000,
  );
  return store.increment(`donation:${ip.trim()}`, windowMs, max);
}

export async function checkZakatCreateRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  const max = readPositiveInt(process.env.RATE_LIMIT_ZAKAT_MAX, 10);
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_ZAKAT_WINDOW_MS,
    10 * 60 * 1000,
  );
  return store.increment(`zakat:${ip.trim()}`, windowMs, max);
}

export async function checkReconcileRateLimit(
  ip: string,
  orderId: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `reconcile:${ip.trim()}:${orderId.trim()}`,
    2 * 60 * 1000,
    6,
  );
}

export async function checkChangePasswordRateLimit(
  userId: string,
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `change-pw:${userId.trim()}:${ip.trim()}`,
    15 * 60 * 1000,
    5,
  );
}

export async function checkSnapCreateRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`snap:${ip.trim()}`, 10 * 60 * 1000, 20);
}

export async function checkPasswordResetIpRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`pw-reset-ip:${ip.trim()}`, 15 * 60 * 1000, 10);
}

export async function checkPasswordResetEmailRateLimit(
  email: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `pw-reset-email:${email.trim().toLowerCase()}`,
    15 * 60 * 1000,
    3,
  );
}

export async function checkPasswordResetSubmitRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`pw-reset-submit:${ip.trim()}`, 15 * 60 * 1000, 10);
}

export async function checkGuestLookupRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`guest-lookup:${ip.trim()}`, 10 * 60 * 1000, 10);
}

export async function checkGuestClaimEmailRateLimit(
  userId: string,
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `guest-claim:${userId.trim()}:${ip.trim()}`,
    15 * 60 * 1000,
    5,
  );
}

export async function checkPrayerAmenRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`prayer-amen:${ip.trim()}`, 60 * 1000, 30);
}

export async function checkProgramReportRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`program-report:${ip.trim()}`, 15 * 60 * 1000, 5);
}

export async function checkAiFeedbackRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`ai-feedback:${ip.trim()}`, 10 * 60 * 1000, 20);
}

export async function checkAccountExportRateLimit(
  userId: string,
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `account-export:${userId.trim()}:${ip.trim()}`,
    15 * 60 * 1000,
    5,
  );
}

export async function checkAccountAnonymizeRateLimit(
  userId: string,
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `account-anonymize:${userId.trim()}:${ip.trim()}`,
    15 * 60 * 1000,
    5,
  );
}

export async function checkOrganizerDocumentUploadRateLimit(
  userId: string,
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `org-doc-upload:${userId.trim()}:${ip.trim()}`,
    15 * 60 * 1000,
    15,
  );
}

export async function checkOrganizerDocumentAccessRateLimit(
  userId: string,
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `org-doc-access:${userId.trim()}:${ip.trim()}`,
    10 * 60 * 1000,
    60,
  );
}

export async function checkOrganizerProfileSaveRateLimit(
  userId: string,
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `org-profile-save:${userId.trim()}:${ip.trim()}`,
    10 * 60 * 1000,
    15,
  );
}

export async function checkOrganizerVerificationSubmitRateLimit(
  userId: string,
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `org-verify-submit:${userId.trim()}:${ip.trim()}`,
    15 * 60 * 1000,
    10,
  );
}

export async function checkReferralTrackRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`referral-track:${ip.trim()}`, 60 * 1000, 30);
}

export async function checkReferralClickDedup(
  ip: string,
  referralCode: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(
    `referral-click:${ip.trim()}:${referralCode.trim().toUpperCase()}`,
    60 * 60 * 1000,
    1,
  );
}

export async function checkOgProgramCardRateLimit(
  ip: string,
  store: AnyRateLimitStore = getDefaultRateLimitStore(),
): Promise<RateLimitResult> {
  return store.increment(`og-program:${ip.trim()}`, 60 * 1000, 30);
}
