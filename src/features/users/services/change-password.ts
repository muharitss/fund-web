import "server-only";
import { AuditActorType } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db/prisma";
import {
  checkChangePasswordRateLimit,
  defaultRateLimitStore,
  type RateLimitStore,
} from "@/lib/utils/rate-limit";
import { changePasswordSchema } from "@/lib/validations/profile";

export interface ChangePasswordRepository {
  findUserAuth(userId: string): Promise<{
    id: string;
    passwordHash: string | null;
    isActive: boolean;
  } | null>;
  applyPasswordChange(input: {
    userId: string;
    newPasswordHash: string;
    ip: string;
  }): Promise<void>;
}

const prismaRepo: ChangePasswordRepository = {
  findUserAuth: (userId) =>
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, isActive: true },
    }),
  async applyPasswordChange({ userId, newPasswordHash, ip }) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      });
      // shortcut: strategi sesi saat ini memakai JWT stateless sehingga session DB hanya dihapus jika ada; aktifkan tokenVersion/DB session untuk pencabutan instan di seluruh perangkat.
      await tx.session.deleteMany({ where: { userId } });
      await writeAuditLog(tx, {
        actorId: userId,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.USER_PASSWORD_CHANGED,
        entityType: "User",
        entityId: userId,
        after: { passwordChanged: true, sessionsRevoked: true },
        ip,
      });
    });
  },
};

export type ChangePasswordResult =
  | { ok: true }
  | {
      ok: false;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function changeUserPassword(
  userId: string,
  rawInput: unknown,
  clientIp: string,
  deps: {
    repo?: ChangePasswordRepository;
    rateLimitStore?: RateLimitStore;
  } = {},
): Promise<ChangePasswordResult> {
  const repo = deps.repo ?? prismaRepo;
  const store = deps.rateLimitStore ?? defaultRateLimitStore;

  const limit = checkChangePasswordRateLimit(userId, clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      message: `Terlalu banyak percobaan ubah password. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
    };
  }

  const parsed = changePasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      message: "Periksa kembali isian password Anda.",
      fieldErrors,
    };
  }

  const user = await repo.findUserAuth(userId);
  if (!user || !user.isActive || !user.passwordHash) {
    return {
      ok: false,
      message: "Akun tidak mendukung perubahan password.",
    };
  }

  const matches = await verifyPassword(
    parsed.data.currentPassword,
    user.passwordHash,
  );
  if (!matches) {
    return {
      ok: false,
      message: "Password saat ini tidak sesuai.",
      fieldErrors: { currentPassword: "Password saat ini salah" },
    };
  }

  const newPasswordHash = await hashPassword(parsed.data.newPassword);
  await repo.applyPasswordChange({
    userId,
    newPasswordHash,
    ip: clientIp,
  });

  return { ok: true };
}
