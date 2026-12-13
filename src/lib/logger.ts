import { maskAccountNumber } from "@/features/audit/services/redact";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogContext {
  requestId?: string;
  orderId?: string;
  durationMs?: number;
  meta?: Record<string, unknown>;
}

const SENSITIVE_LOG_KEYS = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "token",
  "snaptoken",
  "snap_token",
  "accesstoken",
  "access_token",
  "refreshtoken",
  "refresh_token",
  "idtoken",
  "id_token",
  "serverkey",
  "server_key",
  "apikey",
  "api_key",
  "apisecret",
  "api_secret",
  "signaturekey",
  "signature_key",
  "secret",
  "cronsecret",
  "cron_secret",
  "adminpassword",
  "authorization",
  "cookie",
  "setcookie",
  "x-health-token",
  "xhealthtoken",
  "donoremail",
  "donor_email",
  "donorphone",
  "donor_phone",
  "email",
  "phone",
  "whatsapp",
  "aimessage",
  "ai_message",
  "usermessage",
  "user_message",
  "prompt",
  "reply",
  "messagecontent",
]);

const ACCOUNT_LOG_KEYS = new Set([
  "accountnumber",
  "account_number",
  "bankaccountnumber",
]);

function sanitizeLogNode(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 8) return "[TRUNCATED]";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
    };
  }
  if (typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogNode(item, depth + 1));
  }

  const record = value as Record<string, unknown>;
  const cleaned: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(record)) {
    const normalized = key.toLowerCase();
    if (SENSITIVE_LOG_KEYS.has(normalized)) {
      cleaned[key] = "[REDACTED]";
      continue;
    }
    if (ACCOUNT_LOG_KEYS.has(normalized) && typeof entry === "string") {
      cleaned[key] = maskAccountNumber(entry);
      continue;
    }
    cleaned[key] = sanitizeLogNode(entry, depth + 1);
  }
  return cleaned;
}

/** Redaksi field sensitif (secret, token, rekening, PII donor, isi pesan AI) untuk log operasional. */
export function redactLogMeta(value: unknown): unknown {
  if (value === undefined) return undefined;
  return sanitizeLogNode(value);
}

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  module: string;
  message: string;
  requestId?: string;
  orderId?: string;
  durationMs?: number;
  meta?: unknown;
}

export function formatStructuredLog(
  level: LogLevel,
  moduleName: string,
  message: string,
  context: LogContext = {},
): StructuredLogEntry {
  const entry: StructuredLogEntry = {
    timestamp: new Date().toISOString(),
    level,
    module: moduleName,
    message,
  };
  if (context.requestId) entry.requestId = context.requestId;
  if (context.orderId) entry.orderId = context.orderId;
  if (typeof context.durationMs === "number") {
    entry.durationMs = Math.round(context.durationMs);
  }
  if (context.meta !== undefined) {
    entry.meta = redactLogMeta(context.meta);
  }
  return entry;
}

export type LogWriter = (line: string) => void;

export interface StructuredLogger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
}

export function createLogger(
  moduleName: string,
  writers: Partial<Record<LogLevel, LogWriter>> = {},
): StructuredLogger {
  const write = (
    level: LogLevel,
    message: string,
    context: LogContext = {},
  ) => {
    const line = JSON.stringify(
      formatStructuredLog(level, moduleName, message, context),
    );
    const customWriter = writers[level];
    if (customWriter) {
      customWriter(line);
      return;
    }
    if (level === "error") {
      console.error(line);
    } else if (level === "warn") {
      console.warn(line);
    } else {
      console.log(line);
    }
  };

  return {
    debug: (message, context) => write("debug", message, context),
    info: (message, context) => write("info", message, context),
    warn: (message, context) => write("warn", message, context),
    error: (message, context) => write("error", message, context),
  };
}

export const logger = createLogger("app");
