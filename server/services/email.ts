/**
 * Outgoing email (signal alerts, password resets) via plain SMTP (nodemailer).
 *
 * Required env vars (set these as secrets in Replit / your deploy environment —
 * they are NOT included in this repo, and email sending is silently skipped if
 * they're missing so the rest of the app keeps working without them):
 *   SMTP_HOST      e.g. smtp.gmail.com, smtp.sendgrid.net, smtp.resend.com
 *   SMTP_PORT      e.g. 587 (STARTTLS) or 465 (implicit TLS)
 *   SMTP_USER      SMTP auth username
 *   SMTP_PASS      SMTP auth password / API key
 *   SMTP_FROM      "GlidePathway Signals <alerts@yourdomain.com>" (defaults to SMTP_USER)
 *   EMAIL_FROM     optional sender for account email such as password resets,
 *                  e.g. "GlidePathway <no-reply@glidepathway.com>" (defaults to SMTP_FROM)
 *
 * With Resend: SMTP_HOST=smtp.resend.com, SMTP_PORT=465, SMTP_USER=resend,
 * SMTP_PASS=<Resend API key>. SMTP_FROM / EMAIL_FROM must use a domain verified in
 * Resend (e.g. glidepathway.com), because SMTP_USER ("resend") is not an address.
 *
 * Any SMTP-compatible provider works — Gmail (with an app password), SendGrid,
 * Resend, Postmark, Mailgun, etc. all expose an SMTP endpoint.
 */

import nodemailer from "nodemailer";

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
let warnedMissingConfig = false;

function getTransporter() {
  if (transporter) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    if (!warnedMissingConfig) {
      console.warn(
        "[email] SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS not fully set — emails (signal alerts, password resets) will be skipped."
      );
      warnedMissingConfig = true;
    }
    return null;
  }
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

export interface SignalEmailPayload {
  to: string;
  symbol: string;
  signalType: string;
  reason: string;
  price: number;
}

const SIGNAL_LABELS: Record<string, string> = {
  buy: "BUY signal",
  sell: "SELL signal",
  trim: "Take-profit / trim signal",
  stop_loss: "Stop-loss signal",
  target_buy: "Target buy price reached",
  target_sell: "Target sell price reached",
};

export async function sendSignalAlertEmail(payload: SignalEmailPayload): Promise<boolean> {
  const t = process.env.RESEND_API_KEY ? null : getTransporter();
  if (!t && !process.env.RESEND_API_KEY) return false;

  const label = SIGNAL_LABELS[payload.signalType] || payload.signalType;
  const subject = `GlidePathway: ${label} — ${payload.symbol} @ $${payload.price.toFixed(2)}`;
  const text = `${label} for ${payload.symbol}\n\nCurrent price: $${payload.price.toFixed(2)}\n\n${payload.reason}\n\n— This is an educational, rule-based technical alert, not financial advice. GlidePathway does not place trades on your behalf.`;
  const html = `
    <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto;">
      <h2 style="color:#4f46e5; margin-bottom: 4px;">${label}</h2>
      <p style="font-size: 18px; font-weight: 700; margin: 0 0 12px;">${payload.symbol} @ $${payload.price.toFixed(2)}</p>
      <p style="color:#334155; line-height:1.5;">${payload.reason}</p>
      <p style="color:#94a3b8; font-size:12px; margin-top:24px; border-top:1px solid #e2e8f0; padding-top:12px;">
        This is an educational, rule-based technical alert — not financial advice or a recommendation to buy or sell any security. GlidePathway never places trades on your behalf.
      </p>
    </div>
  `;

  try {
    if (!t) {
      return sendViaResendApi({ to: payload.to, subject, text, html }, process.env.SMTP_FROM || process.env.EMAIL_FROM || DEFAULT_FROM);
    }
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;
    await t.sendMail({ from, to: payload.to, subject, text, html });
    return true;
  } catch (err) {
    console.error(`[email] Failed to send signal alert to ${payload.to}:`, err);
    return false;
  }
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** True when SMTP is configured, so callers can tell users whether email will arrive. */
export function isEmailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY || getTransporter() !== null;
}

/**
 * Resend REST API (preferred, same setup as EliteLineup):
 *   RESEND_API_KEY  Resend API key
 *   EMAIL_FROM      e.g. "GlidePathway <no-reply@glidepathway.com>" (domain must be verified in Resend)
 * When RESEND_API_KEY is set it is used for all email; otherwise the SMTP settings above are used.
 */
const DEFAULT_FROM = "GlidePathway <no-reply@glidepathway.com>";

async function sendViaResendApi(message: EmailMessage, from: string): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      console.error(`[email] Resend rejected "${message.subject}": ${body?.message || `HTTP ${res.status}`}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[email] Resend request failed for "${message.subject}":`, err);
    return false;
  }
}

/** Sends an account email (e.g. password reset). Returns false if not configured or the send fails. */
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  if (process.env.RESEND_API_KEY) {
    return sendViaResendApi(message, process.env.EMAIL_FROM || process.env.SMTP_FROM || DEFAULT_FROM);
  }
  const t = getTransporter();
  if (!t) return false;
  try {
    const from = process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER;
    await t.sendMail({ from, ...message });
    return true;
  } catch (err) {
    console.error(`[email] Failed to send "${message.subject}":`, err);
    return false;
  }
}
