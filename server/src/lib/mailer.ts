import nodemailer from "nodemailer";
import { env } from "../config/env";
import type { OtpPurpose } from "../models/Otp";

const transporter = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    })
  : null;

export async function sendOtpEmail(to: string, code: string, purpose: OtpPurpose, minutes: number) {
  const action = purpose === "signup" ? "finish creating your Velox account" : "log in to Velox";
  const subject = `${code} is your Velox verification code`;
  const text = `Use this code to ${action}: ${code}\n\nIt expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email.`;

  if (!transporter) {
    if (env.isProd) throw new Error("Email is not configured: set SMTP_HOST (and SMTP_USER / SMTP_PASS) to send codes.");
    console.log(`[dev] No SMTP configured. ${purpose} code for ${to}: ${code}`);
    return;
  }

  await transporter.sendMail({
    from: env.mailFrom,
    to,
    subject,
    text,
    html: `<p>Use this code to ${action}:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>
<p>It expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email.</p>`,
  });
}
