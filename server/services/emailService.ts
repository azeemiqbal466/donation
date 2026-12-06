import nodemailer, { type Transporter } from 'nodemailer';
import { env, isSmtpConfigured } from '../config/env.ts';

let cachedTransporter: Transporter | null = null;
let isEthereal = false;

async function getTransporter(): Promise<Transporter | null> {
  if (cachedTransporter) return cachedTransporter;

  if (isSmtpConfigured()) {
    cachedTransporter = nodemailer.createTransport({
      host: env.emailHost,
      port: env.emailPort,
      secure: env.emailPort === 465,
      auth: {
        user: env.emailUser,
        pass: env.emailPass,
      },
    });
    isEthereal = false;
    return cachedTransporter;
  }

  try {
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    isEthereal = true;
    return cachedTransporter;
  } catch (err) {
    console.warn('[Email] SMTP not configured and Ethereal test inbox unavailable:', (err as Error).message);
    return null;
  }
}

export interface EmailSendResult {
  sent: boolean;
  previewUrl?: string;
  smtpConfigured: boolean;
}

export async function sendVerificationCodeEmail(
  to: string,
  code: string,
  purpose: 'signup' | 'password_reset'
): Promise<EmailSendResult> {
  const smtpConfigured = isSmtpConfigured();
  const subject =
    purpose === 'signup'
      ? 'Transparent Donation System — Email Verification Code'
      : 'Transparent Donation System — Password Reset Code';

  const heading =
    purpose === 'signup'
      ? 'Verify your email address'
      : 'Reset your account password';

  const bodyText =
    purpose === 'signup'
      ? `Your verification code for Transparent Donation System is: ${code}. It expires in 15 minutes.`
      : `Your password reset verification code for Transparent Donation System is: ${code}. It expires in 15 minutes.`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px; color: #0f1e2e;">
      <h2 style="margin: 0 0 12px; color: #0f2942;">Transparent Donation System</h2>
      <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">Donate With Trust. See Where It Goes.</p>
      <h3 style="margin: 0 0 8px; font-size: 18px;">${heading}</h3>
      <p style="margin: 0 0 20px; line-height: 1.5; font-size: 14px;">
        Enter the following 6-digit verification code to continue. This code expires in 15 minutes.
      </p>
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 16px; text-align: center; border-radius: 6px; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #166534; font-family: monospace;">
        ${code}
      </div>
      <p style="margin: 20px 0 0; font-size: 12px; color: #64748b;">
        If you did not request this code, you can safely ignore this message.
      </p>
    </div>
  `;

  const transporter = await getTransporter();
  if (!transporter) {
    console.log(`[Email Fallback] ${purpose} code generated for ${to} (configure SMTP in .env for real email delivery)`);
    return { sent: false, smtpConfigured };
  }

  try {
    const info = await transporter.sendMail({
      from: env.emailFrom,
      to,
      subject,
      text: bodyText,
      html,
    });
    const previewUrl = isEthereal ? nodemailer.getTestMessageUrl(info) || undefined : undefined;
    if (previewUrl) {
      console.log(`[Email Ethereal Preview] ${to}: ${previewUrl}`);
    }
    return { sent: true, previewUrl, smtpConfigured };
  } catch (err) {
    console.error('[Email] Failed to send email:', (err as Error).message);
    return { sent: false, smtpConfigured };
  }
}

export async function sendNotificationEmail(
  to: string,
  title: string,
  message: string
): Promise<void> {
  if (!isSmtpConfigured()) return;
  const transporter = await getTransporter();
  if (!transporter) return;

  try {
    await transporter.sendMail({
      from: env.emailFrom,
      to,
      subject: `Transparent Donation System — ${title}`,
      text: `${title}\n\n${message}\n\nDonate With Trust. See Where It Goes.`,
    });
  } catch (err) {
    console.error('[Email] Notification email error:', (err as Error).message);
  }
}
