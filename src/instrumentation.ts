export async function register(): Promise<void> {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { getServerEnv } = await import("@/config/env");
    const { createLogger } = await import("@/lib/logger");
    const env = getServerEnv();
    const startupLogger = createLogger("startup");
    if (process.env.VERCEL !== "1" && !env.TRUST_PROXY_HEADERS) {
      startupLogger.warn(
        "TRUST_PROXY_HEADERS belum diaktifkan di production non-Vercel; seluruh request berbagi bucket rate-limit IP 'unknown'.",
      );
    }
    startupLogger.info("Server production siap", {
      meta: {
        appEnv: env.APP_ENV,
        midtransProduction: env.MIDTRANS_IS_PRODUCTION,
        aiProvider: env.AI_PROVIDER,
      },
    });
  }
}
