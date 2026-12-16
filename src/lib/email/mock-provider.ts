import { createLogger } from "@/lib/logger";
import type { EmailProvider, SendEmailInput } from "./provider";

const logger = createLogger("email/mock");

export class MockEmailProvider implements EmailProvider {
  readonly name = "mock";
  readonly sentMessages: SendEmailInput[] = [];

  async send(input: SendEmailInput): Promise<void> {
    this.sentMessages.push(input);
    const domain = input.to.split("@")[1] ?? "unknown";
    logger.info("Email simulasi dikirim (mode mock)", {
      meta: {
        provider: this.name,
        recipientDomain: domain,
        subject: input.subject,
      },
    });
  }
}
