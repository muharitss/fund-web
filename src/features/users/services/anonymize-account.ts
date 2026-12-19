import "server-only";
import {
  AdminSubRole,
  AuditActorType,
  OrganizerMemberStatus,
  ProgramStatus,
  Role,
  VerificationStatus,
  WithdrawalStatus,
} from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { verifyPassword } from "@/lib/auth/password";
import { deleteCloudinaryAsset } from "@/lib/cloudinary/upload";
import { prisma } from "@/lib/db/prisma";
import {
  checkAccountAnonymizeRateLimit,
  getDefaultRateLimitStore,
  type AnyRateLimitStore,
} from "@/lib/utils/rate-limit";
import { anonymizeAccountSchema } from "@/lib/validations/profile";

export interface AnonymizeUserRecord {
  id: string;
  role: Role;
  adminSubRole: AdminSubRole | null;
  passwordHash: string | null;
  imagePublicId: string | null;
  isActive: boolean;
}

export type AnonymizeTxOutcome =
  | { ok: true; imagePublicId: string | null }
  | { ok: false; statusCode: 404 | 409; message: string };

export interface AnonymizeAccountRepository {
  findUserAuth(userId: string): Promise<AnonymizeUserRecord | null>;
  executeAnonymizationTx(input: {
    userId: string;
    ip: string | null;
  }): Promise<AnonymizeTxOutcome>;
}

const prismaRepo: AnonymizeAccountRepository = {
  findUserAuth: (userId) =>
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        adminSubRole: true,
        passwordHash: true,
        imagePublicId: true,
        isActive: true,
      },
    }),
  executeAnonymizationTx: ({ userId, ip }) =>
    prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          role: true,
          adminSubRole: true,
          imagePublicId: true,
          isActive: true,
          organizerProfile: { select: { id: true } },
        },
      });

      if (!user || !user.isActive) {
        return {
          ok: false as const,
          statusCode: 404 as const,
          message: "Akun tidak ditemukan atau sudah tidak aktif.",
        };
      }

      if (user.role === Role.ADMIN) {
        const isSuperAdmin =
          (user.adminSubRole ?? AdminSubRole.SUPER_ADMIN) ===
          AdminSubRole.SUPER_ADMIN;
        if (isSuperAdmin) {
          const activeSuperAdmins = await tx.user.count({
            where: {
              role: Role.ADMIN,
              isActive: true,
              OR: [
                { adminSubRole: AdminSubRole.SUPER_ADMIN },
                { adminSubRole: null },
              ],
            },
          });
          if (activeSuperAdmins <= 1) {
            return {
              ok: false as const,
              statusCode: 409 as const,
              message:
                "Tidak dapat menutup akun Super Admin aktif terakhir di platform.",
            };
          }
        }
        const activeAdmins = await tx.user.count({
          where: { role: Role.ADMIN, isActive: true },
        });
        if (activeAdmins <= 1) {
          return {
            ok: false as const,
            statusCode: 409 as const,
            message: "Tidak dapat menutup akun admin aktif terakhir.",
          };
        }
      }

      if (user.organizerProfile) {
        const organizerId = user.organizerProfile.id;
        const [activePrograms, openWithdrawals] = await Promise.all([
          tx.program.count({
            where: {
              organizerId,
              status: {
                in: [
                  ProgramStatus.ACTIVE,
                  ProgramStatus.APPROVED,
                  ProgramStatus.PENDING,
                ],
              },
            },
          }),
          tx.withdrawal.count({
            where: {
              organizerId,
              status: {
                in: [WithdrawalStatus.PENDING, WithdrawalStatus.APPROVED],
              },
            },
          }),
        ]);

        if (activePrograms > 0) {
          return {
            ok: false as const,
            statusCode: 409 as const,
            message:
              "Penyelenggara yang masih memiliki program berstatus ACTIVE, APPROVED, atau PENDING tidak dapat menutup akun sebelum diselesaikan.",
          };
        }

        if (openWithdrawals > 0) {
          return {
            ok: false as const,
            statusCode: 409 as const,
            message:
              "Penyelenggara yang masih memiliki pengajuan pencairan PENDING atau APPROVED tidak dapat menutup akun sebelum diselesaikan.",
          };
        }
      }

      await tx.user.update({
        where: { id: user.id },
        data: {
          name: "Pengguna Terhapus",
          email: `deleted-${user.id}@anonymized.local`,
          emailVerified: null,
          passwordHash: null,
          image: null,
          imagePublicId: null,
          isActive: false,
          tokenVersion: { increment: 1 },
        },
      });

      await tx.userProfile.updateMany({
        where: { userId: user.id },
        data: { phone: null, address: null, bio: null },
      });

      await Promise.all([
        tx.notification.deleteMany({ where: { userId: user.id } }),
        tx.passwordResetToken.deleteMany({ where: { userId: user.id } }),
        tx.worshipReminder.updateMany({
          where: { userId: user.id },
          data: { isActive: false },
        }),
        tx.fundraiserProfile.updateMany({
          where: { userId: user.id },
          data: { isActive: false, displayName: "Pengguna Terhapus" },
        }),
        tx.organizerMember.updateMany({
          where: {
            userId: user.id,
            status: {
              in: [OrganizerMemberStatus.INVITED, OrganizerMemberStatus.ACTIVE],
            },
          },
          data: { status: OrganizerMemberStatus.REVOKED },
        }),
        ...(user.organizerProfile
          ? [
              tx.organizerMember.updateMany({
                where: {
                  organizerId: user.organizerProfile.id,
                  status: {
                    in: [OrganizerMemberStatus.INVITED, OrganizerMemberStatus.ACTIVE],
                  },
                },
                data: { status: OrganizerMemberStatus.REVOKED },
              }),
              tx.organizerProfile.update({
                where: { id: user.organizerProfile.id },
                data: {
                  verificationStatus: VerificationStatus.REJECTED,
                  rejectionReason: "Akun pemilik ditutup oleh pengguna.",
                },
              }),
            ]
          : []),
      ]);

      // Catatan finansial (amount, status, orderId, paidAt, ledger) wajib immutable; hanya PII kontak yang disamarkan.
      const [donationsRes, prayersRes, zakatRes, fidyahRes] = await Promise.all([
        tx.donation.updateMany({
          where: { userId: user.id },
          data: {
            donorName: "Hamba Allah",
            donorEmail: null,
            donorPhone: null,
            isAnonymous: true,
          },
        }),
        tx.donationPrayer.updateMany({
          where: { donation: { userId: user.id } },
          data: {
            displayName: "Hamba Allah",
            isAnonymous: true,
          },
        }),
        tx.zakatTransaction.updateMany({
          where: { userId: user.id },
          data: {
            muzakkiName: "Hamba Allah",
            muzakkiEmail: null,
            muzakkiPhone: null,
            isAnonymous: true,
          },
        }),
        tx.fidyahKafaratTransaction.updateMany({
          where: { userId: user.id },
          data: {
            payerName: "Hamba Allah",
            payerEmail: null,
            payerPhone: null,
            isAnonymous: true,
          },
        }),
      ]);

      await writeAuditLog(tx, {
        actorId: user.id,
        actorType: AuditActorType.USER,
        action: AUDIT_ACTIONS.USER_ACCOUNT_ANONYMIZED,
        entityType: "User",
        entityId: user.id,
        before: { isActive: true, role: user.role },
        after: {
          isActive: false,
          anonymized: true,
          donationsAnonymized: donationsRes.count,
          prayersAnonymized: prayersRes.count,
          zakatAnonymized: zakatRes.count,
          fidyahAnonymized: fidyahRes.count,
        },
        ip,
      });

      return { ok: true as const, imagePublicId: user.imagePublicId };
    }),
};

export type AnonymizeAccountResult =
  | { ok: true }
  | {
      ok: false;
      statusCode: 400 | 401 | 404 | 409 | 429;
      message: string;
      fieldErrors?: Record<string, string>;
      retryAfterSeconds?: number;
    };

export async function anonymizeUserAccount(
  userId: string,
  rawInput: unknown,
  clientIp: string,
  deps: {
    repo?: AnonymizeAccountRepository;
    rateLimitStore?: AnyRateLimitStore;
    deleteAvatar?: (publicId: string) => Promise<void>;
  } = {},
): Promise<AnonymizeAccountResult> {
  const store = deps.rateLimitStore ?? getDefaultRateLimitStore();
  const limit = await checkAccountAnonymizeRateLimit(userId, clientIp, store);
  if (!limit.allowed) {
    return {
      ok: false,
      statusCode: 429,
      message: `Terlalu banyak percobaan penutupan akun. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  const parsed = anonymizeAccountSchema.safeParse(rawInput);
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
      statusCode: 400,
      message: "Periksa kembali konfirmasi dan password Anda.",
      fieldErrors,
    };
  }

  const repo = deps.repo ?? prismaRepo;
  const user = await repo.findUserAuth(userId);
  if (!user || !user.isActive) {
    return {
      ok: false,
      statusCode: 404,
      message: "Akun tidak ditemukan atau sudah tidak aktif.",
    };
  }

  if (!user.passwordHash) {
    return {
      ok: false,
      statusCode: 400,
      message: "Akun tidak memiliki kredensial password untuk verifikasi.",
    };
  }

  const matches = await verifyPassword(
    parsed.data.currentPassword,
    user.passwordHash,
  );
  if (!matches) {
    return {
      ok: false,
      statusCode: 401,
      message: "Password saat ini tidak sesuai.",
      fieldErrors: { currentPassword: "Password saat ini salah" },
    };
  }

  const txResult = await repo.executeAnonymizationTx({
    userId,
    ip: clientIp || null,
  });

  if (!txResult.ok) {
    return {
      ok: false,
      statusCode: txResult.statusCode,
      message: txResult.message,
    };
  }

  if (txResult.imagePublicId) {
    const removeAsset =
      deps.deleteAvatar ?? ((publicId: string) => deleteCloudinaryAsset(publicId));
    await removeAsset(txResult.imagePublicId).catch((error: unknown) => {
      console.warn(
        "[anonymize-account] Gagal menghapus avatar lama di Cloudinary:",
        error instanceof Error ? error.message : "unknown error",
      );
    });
  }

  return { ok: true };
}
