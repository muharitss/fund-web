import {
  EmailConfigError,
  EmailDeliveryError,
  type EmailProvider,
  type SendEmailInput,
} from "./provider";

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {
    if (!apiKey.trim() || !from.trim()) {
      throw new EmailConfigError(
        "EMAIL_API_KEY dan EMAIL_FROM wajib diisi untuk provider Resend",
      );
    }
  }

  async send(input: SendEmailInput): Promise<void> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
    });

    if (!response.ok) {
      throw new EmailDeliveryError(
        `Pengiriman email gagal (${response.status})`,
      );
    }
  }
}
