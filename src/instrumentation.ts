export async function register(): Promise<void> {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { getServerEnv } = await import("@/config/env");
    const { createLogger } = await import("@/lib/logger");
    const env = getServerEnv();
    createLogger("startup").info("Server production siap", {
      meta: {
        appEnv: env.APP_ENV,
        midtransProduction: env.MIDTRANS_IS_PRODUCTION,
        aiProvider: env.AI_PROVIDER,
      },
    });
  }
}
