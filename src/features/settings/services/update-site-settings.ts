import "server-only";
import { AuditActorType, Prisma } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/features/audit/audit-actions";
import { writeAuditLog } from "@/features/audit/services/write-audit-log";
import type { CurrentUser } from "@/lib/auth/guards";
import { hasAdminPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  normalizeIndonesianPhone,
  siteSettingsInputSchema,
} from "@/lib/validations/site-settings";

export interface SiteSettingsRepository {
  saveInTx(input: {
    actorId: string;
    entries: Array<{ key: string; value: Prisma.InputJsonValue }>;
    ip?: string | null;
  }): Promise<void>;
}

const prismaRepo: SiteSettingsRepository = {
  saveInTx: (input) =>
    prisma.$transaction(async (tx) => {
      const keys = input.entries.map((e) => e.key);
      const existing = await tx.siteSetting.findMany({
        where: { key: { in: keys } },
        select: { key: true, value: true },
      });
      const beforeMap = Object.fromEntries(existing.map((r) => [r.key, r.value]));

      for (const entry of input.entries) {
        await tx.siteSetting.upsert({
          where: { key: entry.key },
          create: {
            key: entry.key,
            value: entry.value,
            updatedById: input.actorId,
          },
          update: {
            value: entry.value,
            updatedById: input.actorId,
          },
        });
      }

      const afterMap = Object.fromEntries(input.entries.map((e) => [e.key, e.value]));
      await writeAuditLog(tx, {
        actorId: input.actorId,
        actorType: AuditActorType.ADMIN,
        action: AUDIT_ACTIONS.SITE_SETTINGS_UPDATED,
        entityType: "SiteSetting",
        entityId: "global",
        before: beforeMap as Prisma.InputJsonValue,
        after: afterMap as Prisma.InputJsonValue,
        ip: input.ip ?? null,
      });
    }),
};

export async function updateSiteSettings(
  actor: CurrentUser | null,
  rawInput: unknown,
  options: { ip?: string | null; onUpdated?: () => void } = {},
  deps: { repo?: SiteSettingsRepository } = {},
): Promise<
  | { ok: true }
  | { ok: false; statusCode: 400 | 403; message: string }
> {
  if (!hasAdminPermission(actor, "SETTINGS_MANAGE")) {
    return { ok: false, statusCode: 403, message: "Hanya super admin yang dapat mengubah pengaturan situs." };
  }

  const parsed = siteSettingsInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Pengaturan situs tidak valid.",
    };
  }

  const data = parsed.data;
  const normalizedWhatsapp = data.contactWhatsapp
    ? normalizeIndonesianPhone(data.contactWhatsapp)
    : null;

  const entries: Array<{ key: string; value: Prisma.InputJsonValue }> = [
    { key: "org.name", value: data.orgName },
    { key: "org.description", value: data.orgDescription },
    { key: "org.logoUrl", value: data.orgLogoUrl ?? "" },
    { key: "org.address", value: data.orgAddress ?? "" },
    { key: "contact.whatsapp", value: normalizedWhatsapp ?? "" },
    { key: "contact.email", value: data.contactEmail ?? "" },
    { key: "contact.website", value: data.contactWebsite ?? "" },
    { key: "social.instagram", value: data.socialInstagram ?? "" },
    { key: "social.facebook", value: data.socialFacebook ?? "" },
    { key: "social.youtube", value: data.socialYoutube ?? "" },
    { key: "social.tiktok", value: data.socialTiktok ?? "" },
    {
      key: "legal.items",
      value: data.legalItems as unknown as Prisma.InputJsonValue,
    },
    { key: "banner.isActive", value: data.bannerIsActive },
    { key: "banner.text", value: data.bannerText ?? "" },
    { key: "banner.linkUrl", value: data.bannerLinkUrl ?? "" },
  ];

  const repo = deps.repo ?? prismaRepo;
  await repo.saveInTx({
    actorId: actor.id,
    entries,
    ip: options.ip,
  });

  options.onUpdated?.();
  return { ok: true };
}
