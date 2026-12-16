import { prisma } from "@/lib/db/prisma";
import { signPayloadToken, verifyPayloadToken } from "@/lib/security/signed-token";

const UNSUBSCRIBE_PURPOSE = "program-update-unsubscribe";
const UNSUBSCRIBE_TTL_MS = 180 * 24 * 60 * 60 * 1000;

function getAppBaseUrl(): string {
  const raw =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function createUnsubscribeToken(
  email: string,
  nowMs: number = Date.now(),
): string {
  return signPayloadToken(UNSUBSCRIBE_PURPOSE, {
    email: email.trim().toLowerCase(),
    exp: nowMs + UNSUBSCRIBE_TTL_MS,
  });
}

export function verifyUnsubscribeToken(
  token: string,
  nowMs: number = Date.now(),
): string | null {
  const payload = verifyPayloadToken<{ email: string; exp: number }>(
    UNSUBSCRIBE_PURPOSE,
    token,
    nowMs,
  );
  if (!payload?.email) return null;
  const clean = payload.email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? clean : null;
}

export function buildProgramUpdateUnsubscribeUrl(email: string): string {
  const token = createUnsubscribeToken(email);
  return `${getAppBaseUrl()}/api/notifications/unsubscribe?token=${encodeURIComponent(token)}`;
}

export interface UnsubscribeRepository {
  recordOptOut(email: string): Promise<void>;
}

const prismaRepo: UnsubscribeRepository = {
  async recordOptOut(email) {
    await prisma.$transaction(async (tx) => {
      await tx.notificationOptOut.upsert({
        where: { email },
        create: { email },
        update: {},
      });
      const user = await tx.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (user) {
        await tx.notificationPreference.upsert({
          where: { userId: user.id },
          create: { userId: user.id, emailProgramUpdate: false },
          update: { emailProgramUpdate: false },
        });
      }
    });
  },
};

export async function processUnsubscribeToken(
  token: string,
  repo: UnsubscribeRepository = prismaRepo,
): Promise<{ ok: true; email: string } | { ok: false; message: string }> {
  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return {
      ok: false,
      message: "Tautan berhenti berlangganan tidak valid atau sudah kedaluwarsa.",
    };
  }
  await repo.recordOptOut(email);
  return { ok: true, email };
}
