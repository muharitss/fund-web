import { MockEmailProvider } from "./mock-provider";
import { EmailConfigError, type EmailProvider } from "./provider";
import { ResendEmailProvider } from "./resend-provider";

export type { EmailProvider, SendEmailInput } from "./provider";
export { EmailConfigError, EmailDeliveryError } from "./provider";
export { MockEmailProvider } from "./mock-provider";
export { ResendEmailProvider } from "./resend-provider";

export function getEmailProvider(
  env: Record<string, string | undefined> = process.env,
): EmailProvider {
  const provider = env.EMAIL_PROVIDER?.trim().toLowerCase() || "mock";

  if (provider === "resend") {
    const apiKey = env.EMAIL_API_KEY?.trim() ?? "";
    const from = env.EMAIL_FROM?.trim() ?? "";
    if (!apiKey || !from) {
      throw new EmailConfigError(
        "EMAIL_API_KEY dan EMAIL_FROM wajib diisi saat EMAIL_PROVIDER=resend",
      );
    }
    return new ResendEmailProvider(apiKey, from);
  }

  if (provider !== "mock") {
    throw new EmailConfigError(`EMAIL_PROVIDER tidak dikenal: ${provider}`);
  }

  return new MockEmailProvider();
}
