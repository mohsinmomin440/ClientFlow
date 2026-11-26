import { Resend } from "resend";

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

export interface SendEmailResult {
  sent: boolean;
  configured: boolean;
  id?: string;
  reason?: string;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    // Do not fabricate success when Resend API key is absent
    return {
      sent: false,
      configured: false,
      reason: "RESEND_API_KEY is not configured in the environment.",
    };
  }

  const from = process.env.EMAIL_FROM?.trim() || "ClientFlow <noreply@clientflow.local>";
  const resend = new Resend(apiKey);

  try {
    const response = await resend.emails.send({
      from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });

    if (response.error) {
      return {
        sent: false,
        configured: true,
        reason: response.error.message,
      };
    }

    return {
      sent: true,
      configured: true,
      id: response.data?.id,
    };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      reason: err instanceof Error ? err.message : "Email dispatch failed.",
    };
  }
}
