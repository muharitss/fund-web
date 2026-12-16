import { createHash } from "crypto";
import { getUniqueViolationTarget } from "@/lib/db/prisma-errors";
import { prisma } from "@/lib/db/prisma";

export interface DispatchLogStore {
  claimDispatch(input: {
    dedupeKey: string;
    channel: string;
    eventType: string;
    recipient: string;
    status: string;
  }): Promise<boolean>;
  updateDispatchStatus?(dedupeKey: string, status: string): Promise<void>;
}

export const prismaDispatchLogStore: DispatchLogStore = {
  async claimDispatch(input) {
    try {
      await prisma.notificationDispatchLog.create({
        data: {
          dedupeKey: input.dedupeKey,
          channel: input.channel,
          eventType: input.eventType,
          recipient: input.recipient,
          status: input.status,
        },
      });
      return true;
    } catch (error) {
      if (getUniqueViolationTarget(error).includes("dedupe_key")) {
        return false;
      }
      throw error;
    }
  },
  async updateDispatchStatus(dedupeKey, status) {
    await prisma.notificationDispatchLog.updateMany({
      where: { dedupeKey },
      data: { status },
    });
  },
};

export function hashRecipientIdentifier(value: string): string {
  return createHash("sha256")
    .update(value.trim().toLowerCase())
    .digest("hex")
    .slice(0, 16);
}

export function maskEmailForLog(email: string): string {
  const domain = email.split("@")[1] ?? "unknown";
  return `***@${domain.toLowerCase()}`;
}

export function getNotificationBaseUrl(): string {
  const raw =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}
