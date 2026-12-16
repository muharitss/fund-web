import "server-only";
import { AuditActorType, Prisma } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  programPackagesListSchema,
  type ProgramPackageInput,
} from "@/lib/validations/program-package";

/** Sinkronkan daftar paket donasi milik sebuah program di dalam transaksi database. */
export async function syncProgramPackagesInTx(
  tx: Prisma.TransactionClient,
  programId: string,
  packages: ProgramPackageInput[],
): Promise<void> {
  const existing = await tx.programPackage.findMany({
    where: { programId },
    select: { id: true },
  });
  const existingIds = new Set(existing.map((item) => item.id));
  const keptIds: string[] = [];

  for (let idx = 0; idx < packages.length; idx += 1) {
    const pkg = packages[idx]!;
    if (pkg.id && existingIds.has(pkg.id)) {
      keptIds.push(pkg.id);
      await tx.programPackage.update({
        where: { id: pkg.id },
        data: {
          title: pkg.title,
          description: pkg.description ?? null,
          unitLabel: pkg.unitLabel,
          unitAmount: pkg.unitAmount,
          sortOrder: idx,
          isActive: pkg.isActive,
        },
      });
    } else {
      const created = await tx.programPackage.create({
        data: {
          programId,
          title: pkg.title,
          description: pkg.description ?? null,
          unitLabel: pkg.unitLabel,
          unitAmount: pkg.unitAmount,
          sortOrder: idx,
          isActive: pkg.isActive,
        },
        select: { id: true },
      });
      keptIds.push(created.id);
    }
  }

  await tx.programPackage.deleteMany({
    where: {
      programId,
      ...(keptIds.length > 0 ? { id: { notIn: keptIds } } : {}),
    },
  });
}

export async function saveAdminProgramPackages(
  actor: CurrentUser | null,
  programId: string,
  rawPackages: unknown,
  context: { ip?: string | null } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 400 | 403 | 404; message: string }
> {
  if (!hasAdminPermission(actor, "VERIFIER_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin yang dapat mengelola paket program di sini.",
    };
  }

  const parsed = programPackagesListSchema.safeParse(rawPackages);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message:
        parsed.error.issues[0]?.message ?? "Data paket donasi tidak valid.",
    };
  }

  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true },
  });
  if (!program) {
    return { ok: false, statusCode: 404, message: "Program tidak ditemukan." };
  }

  await prisma.$transaction(async (tx) => {
    await syncProgramPackagesInTx(tx, program.id, parsed.data);
    await writeAuditLog(tx, {
      actorId: actor.id,
      actorType: AuditActorType.ADMIN,
      action: AUDIT_ACTIONS.PROGRAM_PACKAGES_UPDATED,
      entityType: "Program",
      entityId: program.id,
      after: { packageCount: parsed.data.length },
      ip: context.ip ?? null,
    });
  });

  return { ok: true };
}
