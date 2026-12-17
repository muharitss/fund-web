import "server-only";
import { AdminSubRole, AuditActorType, Prisma, Role } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  zakatConfigInputSchema,
  type ZakatConfigInput,
} from "@/lib/validations/zakat-config";
import {
  mapZakatConfigRow,
  type ActiveZakatConfig,
  type ZakatConfigRow,
} from "./get-active-config";

export interface SaveZakatConfigRepository {
  activateNewConfig(input: {
    data: ZakatConfigInput;
    actorId: string;
    ip?: string | null;
  }): Promise<ZakatConfigRow>;
}

function toAuditSnapshot(config: ActiveZakatConfig): Prisma.InputJsonValue {
  return {
    id: config.id,
    isActive: config.isActive,
    effectiveFrom: config.effectiveFrom,
    goldPricePerGram: config.goldPricePerGram,
    silverPricePerGram: config.silverPricePerGram,
    nisabGoldGrams: config.nisabGoldGrams,
    nisabSilverGrams: config.nisabSilverGrams,
    nisabIncomeMonthly: config.nisabIncomeMonthly,
    nisabMaal: config.nisabMaal,
    nisabAgricultureKg: config.nisabAgricultureKg,
    agricultureCommodityPricePerKg: config.agricultureCommodityPricePerKg,
    rateIncome: config.rateIncome,
    rateMaal: config.rateMaal,
    rateAgricultureRain: config.rateAgricultureRain,
    rateAgricultureIrrigated: config.rateAgricultureIrrigated,
    fitrahAmountPerPerson: config.fitrahAmountPerPerson,
    fitrahRiceKgPerPerson: config.fitrahRiceKgPerPerson,
    fidyahAmountPerDay: config.fidyahAmountPerDay,
    kafaratMealUnitAmount: config.kafaratMealUnitAmount,
    hijriYear: config.hijriYear,
    sourceNote: config.sourceNote,
  };
}

const prismaRepo: SaveZakatConfigRepository = {
  activateNewConfig: ({ data, actorId, ip }) =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742002)`;

      const previous = await tx.zakatCalculationConfig.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
      });

      await tx.zakatCalculationConfig.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });

      const created = await tx.zakatCalculationConfig.create({
        data: {
          isActive: true,
          effectiveFrom: data.effectiveFrom,
          goldPricePerGram: String(data.goldPricePerGram),
          silverPricePerGram: String(data.silverPricePerGram),
          nisabGoldGrams: String(data.nisabGoldGrams),
          nisabSilverGrams: String(data.nisabSilverGrams),
          nisabIncomeMonthly: String(data.nisabIncomeMonthly),
          nisabMaal: String(data.nisabMaal),
          nisabAgricultureKg: String(data.nisabAgricultureKg),
          agricultureCommodityPricePerKg: String(
            data.agricultureCommodityPricePerKg,
          ),
          rateIncome: String(data.rateIncome),
          rateMaal: String(data.rateMaal),
          rateAgricultureRain: String(data.rateAgricultureRain),
          rateAgricultureIrrigated: String(data.rateAgricultureIrrigated),
          fitrahAmountPerPerson: String(data.fitrahAmountPerPerson),
          fitrahRiceKgPerPerson:
            data.fitrahRiceKgPerPerson !== null
              ? String(data.fitrahRiceKgPerPerson)
              : null,
          fidyahAmountPerDay: String(data.fidyahAmountPerDay),
          kafaratMealUnitAmount: String(data.kafaratMealUnitAmount),
          hijriYear: data.hijriYear,
          sourceNote: data.sourceNote,
          createdById: actorId,
        },
      });

      await writeAuditLog(tx, {
        actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.ZAKAT_CONFIG_ACTIVATED,
        entityType: "ZakatCalculationConfig",
        entityId: created.id,
        before: previous
          ? toAuditSnapshot(mapZakatConfigRow(previous))
          : undefined,
        after: toAuditSnapshot(mapZakatConfigRow(created)),
        ip,
      });

      return created;
    }),
};

export interface SaveZakatConfigContext {
  actor: { id: string; role: Role; adminSubRole?: AdminSubRole | null } | null;
  ip?: string | null;
}

export type SaveZakatConfigResult =
  | { ok: true; config: ActiveZakatConfig }
  | {
      ok: false;
      statusCode: 400 | 401 | 403;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export async function saveAndActivateZakatConfig(
  rawInput: unknown,
  context: SaveZakatConfigContext,
  repo: SaveZakatConfigRepository = prismaRepo,
): Promise<SaveZakatConfigResult> {
  if (!context.actor) {
    return {
      ok: false,
      statusCode: 401,
      message: "Autentikasi diperlukan.",
    };
  }

  if (!hasAdminPermission(context.actor, "FINANCE_MANAGE")) {
    return {
      ok: false,
      statusCode: 403,
      message: "Hanya admin keuangan yang dapat mengubah konfigurasi nisab zakat.",
    };
  }

  const parsed = zakatConfigInputSchema.safeParse(rawInput);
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
      message: "Data konfigurasi nisab tidak valid.",
      fieldErrors,
    };
  }

  const created = await repo.activateNewConfig({
    data: parsed.data,
    actorId: context.actor.id,
    ip: context.ip,
  });

  return {
    ok: true,
    config: mapZakatConfigRow(created),
  };
}
