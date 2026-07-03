/**
 * Email notifications for signal alerts, via plain SMTP (nodemailer).
 *
 * Required env vars (set these as secrets in Replit / your deploy environment —
 * they are NOT included in this repo, and email sending is silently skipped if
 * they're missing so the rest of the app keeps working without them):
 *   SMTP_HOST      e.g. smtp.gmail.com, smtp.sendgrid.net, smtp.resend.com
 *   SMTP_PORT      e.g. 587 (STARTTLS) or 465 (implicit TLS)
 *   SMTP_USER      SMTP auth username
 *   SMTP_PASS      SMTP auth password / API key
 *   SMTP_FROM      "GlidePathway Signals <alerts@yourdomain.com>" (defaults to SMTP_USER)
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
        "[email] SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS not fully set — signal alert emails will be skipped (in-app notifications still work)."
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
  const t = getTransporter();
  if (!t) return false;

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
    const from = process.env.SMTP_FROM || process.env.SMTP_USER;
    await t.sendMail({ from, to: payload.to, subject, text, html });
    return true;
  } catch (err) {
    console.error(`[email] Failed to send signal alert to ${payload.to}:`, err);
    return false;
  }
}
