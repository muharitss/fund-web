import "server-only";
import { createHash, randomBytes } from "crypto";
import { AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import { getEmailProvider, type EmailProvider } from "@/lib/email";
import { createLogger } from "@/lib/logger";
import {
  checkPasswordResetEmailRateLimit,
  checkPasswordResetIpRateLimit,
  checkPasswordResetSubmitRateLimit,
  getDefaultAuthRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";

const logger = createLogger("auth/password-reset");

export const PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
export const GENERIC_RESET_REQUEST_MESSAGE =
  "Jika email terdaftar dan aktif, tautan reset password telah dikirim ke kotak masuk Anda.";

export function hashPasswordResetToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

function getAppBaseUrl(): string {
  const url =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

function extractFieldErrors(
  issues: { path: (string | number)[]; message: string }[],
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
  userIsActive: boolean;
}

export interface PasswordResetRepository {
  findActiveUserByEmail(
    email: string,
  ): Promise<{ id: string; email: string; name: string | null } | null>;
  replaceResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  consumeTokenAndResetPassword(input: {
    tokenHash: string;
    newPasswordHash: string;
    ip: string;
    now: Date;
  }): Promise<"OK" | "INVALID_OR_EXPIRED">;
}

const prismaRepo: PasswordResetRepository = {
  async findActiveUserByEmail(email) {
    return prisma.user.findFirst({
      where: { email, isActive: true },
      select: { id: true, email: true, name: true },
    });
  },
  async replaceResetToken({ userId, tokenHash, expiresAt }) {
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.deleteMany({
        where: { userId, usedAt: null },
      });
      await tx.passwordResetToken.create({
        data: { userId, tokenHash, expiresAt },
      });
    });
  },
  async consumeTokenAndResetPassword({ tokenHash, newPasswordHash, ip, now }) {
    return prisma.$transaction(async (tx) => {
      const record = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          userId: true,
          expiresAt: true,
          usedAt: true,
          user: { select: { isActive: true } },
        },
      });

      if (
        !record ||
        record.usedAt !== null ||
        record.expiresAt <= now ||
        !record.user.isActive
      ) {
        return "INVALID_OR_EXPIRED";
      }

      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        return "INVALID_OR_EXPIRED";
      }

      await tx.passwordResetToken.deleteMany({
        where: {
          userId: record.userId,
          id: { not: record.id },
          usedAt: null,
        },
      });

      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash: newPasswordHash,
          tokenVersion: { increment: 1 },
        },
      });

      await writeAuditLog(tx, {
        actorId: record.userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.USER_PASSWORD_RESET,
        entityType: "User",
        entityId: record.userId,
        after: { passwordReset: true, sessionsRevoked: true },
        ip,
      });

      return "OK";
    });
  },
};

export interface PasswordResetDeps {
  repo?: PasswordResetRepository;
  emailProvider?: EmailProvider;
  rateLimitStore?: AnyRateLimitStore;
  now?: () => Date;
}

export type RequestPasswordResetResult =
  | { ok: true; message: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export async function requestPasswordReset(
  rawInput: unknown,
  clientIp: string,
  deps: PasswordResetDeps = {},
): Promise<RequestPasswordResetResult> {
  const parsed = forgotPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Masukkan alamat email yang valid.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const store = deps.rateLimitStore ?? getDefaultAuthRateLimitStore();
  const ipLimit = await checkPasswordResetIpRateLimit(clientIp, store);
  if (!ipLimit.allowed) {
    return {
      ok: false,
      message: `Terlalu banyak permintaan reset password. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
    };
  }

  const emailLimit = await checkPasswordResetEmailRateLimit(
    parsed.data.email,
    store,
  );
  if (!emailLimit.allowed) {
    // Kembalikan pesan sukses generik agar penyerang tidak bisa mendeteksi akun lewat batas per-email.
    return { ok: true, message: GENERIC_RESET_REQUEST_MESSAGE };
  }

  const repo = deps.repo ?? prismaRepo;
  const user = await repo.findActiveUserByEmail(parsed.data.email);
  if (!user) {
    return { ok: true, message: GENERIC_RESET_REQUEST_MESSAGE };
  }

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashPasswordResetToken(rawToken);
  const now = deps.now ? deps.now() : new Date();
  const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TOKEN_TTL_MS);

  await repo.replaceResetToken({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  const resetUrl = `${getAppBaseUrl()}/reset-password?token=${rawToken}`;
  const provider = deps.emailProvider ?? getEmailProvider();
  try {
    await provider.send({
      to: user.email,
      subject: "Reset Password Akun Fund & Zakat",
      text: [
        `Assalamu'alaikum ${user.name ?? "Sahabat Baik"},`,
        "",
        "Kami menerima permintaan reset password untuk akun Fund & Zakat Anda.",
        `Buka tautan berikut dalam 30 menit untuk mengatur password baru: ${resetUrl}`,
        "",
        "Jika Anda tidak merasa meminta reset password, abaikan email ini.",
      ].join("\n"),
    });
  } catch (error) {
    logger.error("Gagal mengirim email reset password", {
      meta: { error },
    });
  }

  return { ok: true, message: GENERIC_RESET_REQUEST_MESSAGE };
}

export type ResetPasswordResult =
  | { ok: true; message: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export async function resetPasswordWithToken(
  rawInput: unknown,
  clientIp: string,
  deps: PasswordResetDeps = {},
): Promise<ResetPasswordResult> {
  const store = deps.rateLimitStore ?? getDefaultAuthRateLimitStore();
  const limit = await checkPasswordResetSubmitRateLimit(clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      message: `Terlalu banyak percobaan reset password. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
    };
  }

  const parsed = resetPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali isian password baru Anda.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const tokenHash = hashPasswordResetToken(parsed.data.token);
  const newPasswordHash = await hashPassword(parsed.data.password);
  const now = deps.now ? deps.now() : new Date();

  const status = await repo.consumeTokenAndResetPassword({
    tokenHash,
    newPasswordHash,
    ip: clientIp,
    now,
  });

  if (status === "INVALID_OR_EXPIRED") {
    return {
      ok: false,
      message:
        "Tautan reset password tidak valid, sudah digunakan, atau telah kedaluwarsa.",
    };
  }

  return {
    ok: true,
    message:
      "Password berhasil diperbarui. Silakan masuk menggunakan password baru Anda.",
  };
}
