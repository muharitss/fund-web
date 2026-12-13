export const DEFAULT_DEMO_PASSWORD = "DemoFundZakat2026!";

export function isProductionEnv(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.NODE_ENV === "production";
}

export function assertSeedAllowed(env: NodeJS.ProcessEnv = process.env): void {
  if (isProductionEnv(env) && env.ALLOW_PROD_SEED !== "true") {
    throw new Error(
      "Seed ditolak pada NODE_ENV=production. Set ALLOW_PROD_SEED=true jika benar-benar ingin menjalankan seed di production.",
    );
  }
}

export function getDemoPassword(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.SEED_DEMO_PASSWORD?.trim();
  return raw && raw.length >= 8 ? raw : DEFAULT_DEMO_PASSWORD;
}

/** Pembangkit angka acak deterministik (Mulberry32) agar seed konsisten antar eksekusi. */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getSeedAnchorDate(now: Date = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 9, 0, 0, 0),
  );
}

export function daysAgo(anchor: Date, days: number): Date {
  return new Date(anchor.getTime() - days * 86_400_000);
}

export function daysFromNow(anchor: Date, days: number): Date {
  return new Date(anchor.getTime() + days * 86_400_000);
}
