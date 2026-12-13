import { createLogger, redactLogMeta } from "@/lib/logger";

export interface ErrorCaptureContext {
  module: string;
  requestId?: string;
  orderId?: string;
  meta?: Record<string, unknown>;
}

export interface ErrorTracker {
  captureException(error: unknown, context: ErrorCaptureContext): void;
}

export function isErrorTrackingConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(env.SENTRY_DSN?.trim());
}

const monitoringLogger = createLogger("monitoring");

export const defaultErrorTracker: ErrorTracker = {
  captureException(error, context) {
    const scrubbedMeta = redactLogMeta({
      ...(context.meta ?? {}),
      error:
        error instanceof Error
          ? { name: error.name, message: error.message }
          : String(error),
      sentryDsnConfigured: isErrorTrackingConfigured(),
    }) as Record<string, unknown>;

    monitoringLogger.error("Unhandled error captured", {
      requestId: context.requestId,
      orderId: context.orderId,
      meta: {
        sourceModule: context.module,
        ...scrubbedMeta,
      },
    });
  },
};

export function captureAppError(
  error: unknown,
  context: ErrorCaptureContext,
  tracker: ErrorTracker = defaultErrorTracker,
): void {
  tracker.captureException(error, context);
}
