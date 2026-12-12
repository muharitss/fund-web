import "server-only";
import type { AuditActorType, Prisma } from "@prisma/client";

export interface WriteAuditLogInput {
  actorId?: string | null;
  actorType: AuditActorType;
  action: string;
  entityType: string;
  entityId: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  ip?: string | null;
}

export interface AuditLogWriter {
  auditLog: {
    create: (args: {
      data: {
        actorId: string | null;
        actorType: AuditActorType;
        action: string;
        entityType: string;
        entityId: string;
        before?: Prisma.InputJsonValue;
        after?: Prisma.InputJsonValue;
        ip: string | null;
      };
    }) => Promise<unknown>;
  };
}

export async function writeAuditLog(
  client: AuditLogWriter,
  input: WriteAuditLogInput,
): Promise<void> {
  await client.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      actorType: input.actorType,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      before: input.before,
      after: input.after,
      ip: input.ip ?? null,
    },
  });
}
