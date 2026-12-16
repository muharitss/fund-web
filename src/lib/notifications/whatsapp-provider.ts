import { createLogger } from "@/lib/logger";

const waLogger = createLogger("notifications/whatsapp");

export interface SendWhatsAppInput {
  to: string;
  message: string;
}

export interface WhatsAppSendResult {
  ok: boolean;
  skipped?: boolean;
}

export interface WhatsAppNotificationProvider {
  sendMessage(input: SendWhatsAppInput): Promise<WhatsAppSendResult>;
}

class DisabledWhatsAppProvider implements WhatsAppNotificationProvider {
  async sendMessage(): Promise<WhatsAppSendResult> {
    return { ok: true, skipped: true };
  }
}

class MockWhatsAppProvider implements WhatsAppNotificationProvider {
  async sendMessage(input: SendWhatsAppInput): Promise<WhatsAppSendResult> {
    const suffix = input.to.slice(-4);
    waLogger.info("Simulasi pesan WhatsApp dikirim (mode mock)", {
      meta: { phoneSuffix: `***${suffix}`, length: input.message.length },
    });
    return { ok: true };
  }
}

export function getWhatsAppProvider(
  env: Record<string, string | undefined> = process.env,
): WhatsAppNotificationProvider {
  const mode = env.WHATSAPP_PROVIDER?.trim().toLowerCase() || "disabled";
  if (mode === "mock" && env.NODE_ENV !== "production") {
    return new MockWhatsAppProvider();
  }
  // shortcut: provider eksternal (Fonnte/Meta Cloud API) belum dikonfigurasi; fallback non-aktif aman.
  return new DisabledWhatsAppProvider();
}
