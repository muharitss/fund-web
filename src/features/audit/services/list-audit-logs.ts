import "server-only";
import { AuditActorType, Prisma } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { prisma } from "@/lib/db/prisma";

export interface AuditDiffRow {
  key: string;
  before: string;
  after: string;
  changed: boolean;
}

function formatDiffValue(val: unknown): string {
  if (val === undefined) return "—";
  if (val === null) return "null";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return JSON.stringify(val);
}

export function computeAuditDiff(before: unknown, after: unknown): AuditDiffRow[] {
  const beforeObj =
    before && typeof before === "object" && !Array.isArray(before)
      ? (before as Record<string, unknown>)
      : {};
  const afterObj =
    after && typeof after === "object" && !Array.isArray(after)
      ? (after as Record<string, unknown>)
      : {};

  const keys = Array.from(
    new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)]),
  );

  if (keys.length === 0 && (before !== null && before !== undefined || after !== null && after !== undefined)) {
    const bStr = formatDiffValue(before);
    const aStr = formatDiffValue(after);
    return [{ key: "(nilai)", before: bStr, after: aStr, changed: bStr !== aStr }];
  }

  return keys.map((key) => {
    const bStr = formatDiffValue(beforeObj[key]);
    const aStr = formatDiffValue(afterObj[key]);
    return {
      key,
      before: bStr,
      after: aStr,
      changed: bStr !== aStr,
    };
  });
}

export async function listAuditLogs(params: {
  actorId?: string;
  actorType?: AuditActorType;
  action?: string;
  entityType?: string;
  entityId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 25));
  const where: Prisma.AuditLogWhereInput = {};

  if (params.actorId?.trim()) where.actorId = params.actorId.trim();
  if (params.actorType) where.actorType = params.actorType;
  if (params.action?.trim()) where.action = params.action.trim();
  if (params.entityType?.trim()) where.entityType = params.entityType.trim();
  if (params.entityId?.trim()) {
    where.entityId = { contains: params.entityId.trim(), mode: "insensitive" };
  }

  const createdAt: Prisma.DateTimeFilter = {};
  if (params.dateFrom) {
    const d = new Date(`${params.dateFrom}T00:00:00+07:00`);
    if (!Number.isNaN(d.getTime())) createdAt.gte = d;
  }
  if (params.dateTo) {
    const d = new Date(`${params.dateTo}T23:59:59.999+07:00`);
    if (!Number.isNaN(d.getTime())) createdAt.lte = d;
  }
  if (Object.keys(createdAt).length > 0) where.createdAt = createdAt;

  const [total, items] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const actorIds = Array.from(
    new Set(items.map((i) => i.actorId).filter((id): id is string => Boolean(id))),
  );
  const actors =
    actorIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
  const actorMap = new Map(actors.map((a) => [a.id, a]));

  return {
    items: items.map((item) => ({
      ...item,
      actor: item.actorId ? (actorMap.get(item.actorId) ?? null) : null,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    actionOptions: Object.values(AUDIT_ACTIONS),
  };
}

export async function getAuditLogDetail(id: string) {
  const log = await prisma.auditLog.findUnique({ where: { id } });
  if (!log) return null;

  const actor = log.actorId
    ? await prisma.user.findUnique({
        where: { id: log.actorId },
        select: { id: true, name: true, email: true, role: true },
      })
    : null;

  return {
    ...log,
    actor,
    diff: computeAuditDiff(log.before, log.after),
  };
}
