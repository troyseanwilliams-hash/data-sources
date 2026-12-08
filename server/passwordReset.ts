/**
 * Forgot-password flow.
 *
 *   POST /api/auth/forgot-password  { email }            -> always 200 (never reveals whether an account exists)
 *   POST /api/auth/reset-password   { token, password }  -> sets the new password, signs out other sessions
 *
 * Tokens are random 32-byte values sent only by email. The database stores a SHA-256
 * hash of each token, never the token itself. Tokens expire after 1 hour and work once.
 */
import type { Express, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { pool } from "./db";
import { authStorage } from "./replit_integrations/auth";
import { sendEmail } from "./services/email";
import { getTrustedBaseUrl } from "./stripeRoutes";

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_REQUESTS_PER_HOUR = 3;
const MIN_PASSWORD_LENGTH = 8;

const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id          SERIAL PRIMARY KEY,
      user_id     VARCHAR NOT NULL,
      token_hash  VARCHAR(64) NOT NULL UNIQUE,
      expires_at  TIMESTAMPTZ NOT NULL,
      used_at     TIMESTAMPTZ,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens (user_id)`);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function resetEmail(firstName: string | null | undefined, link: string) {
  const name = firstName?.trim() ? firstName.trim() : "there";
  const text = `Hi ${name},

We received a request to reset your GlidePathway password. Use this link within the next hour:

${link}

If you didn't ask for this, you can ignore this email. Your password won't change.

— GlidePathway`;
  const html = `
    <div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;color:#0f172a;">
      <h2 style="color:#4f46e5;margin-bottom:8px;">Reset your password</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>We received a request to reset your GlidePathway password. This link works once and expires in 1 hour.</p>
      <p style="margin:28px 0;">
        <a href="${escapeHtml(link)}" style="background:#4f46e5;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;">Choose a new password</a>
      </p>
      <p style="color:#64748b;font-size:13px;">Or paste this link into your browser:<br>${escapeHtml(link)}</p>
      <p style="color:#94a3b8;font-size:12px;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:12px;">
        If you didn't ask for this, you can ignore this email. Your password won't change.
      </p>
    </div>`;
  return { subject: "Reset your GlidePathway password", text, html };
}

export async function registerPasswordResetRoutes(app: Express) {
  try {
    await ensureTable();
  } catch (e: any) {
    console.warn("[password-reset] could not create table:", e.message);
  }

  app.post("/api/auth/forgot-password", async (req: Request, res: Response) => {
    const generic = { message: "If an account exists for that email, we've sent a link to reset your password." };
    try {
      const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
      if (!email) return res.status(400).json({ message: "Please enter your email address." });

      const user = await authStorage.getUserByEmail(email);
      if (!user || !user.email) return res.json(generic);

      // Light rate limit per account so the form can't be used to flood someone's inbox.
      const recent = await pool.query(
        `SELECT COUNT(*)::int AS n FROM password_reset_tokens WHERE user_id = $1 AND created_at > NOW() - INTERVAL '1 hour'`,
        [user.id],
      );
      if ((recent.rows[0]?.n ?? 0) >= MAX_REQUESTS_PER_HOUR) return res.json(generic);

      const token = crypto.randomBytes(32).toString("hex");
      await pool.query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
        [user.id, hashToken(token), new Date(Date.now() + TOKEN_TTL_MS)],
      );

      const link = `${getTrustedBaseUrl(req)}/reset-password?token=${token}`;
      const sent = await sendEmail({ to: user.email, ...resetEmail(user.firstName, link) });
      if (!sent) console.error(`[password-reset] email not sent for user ${user.id} (check SMTP settings)`);

      res.json(generic);
    } catch (e: any) {
      console.error("[password-reset] forgot-password failed:", e.message);
      res.json(generic);
    }
  });

  app.post("/api/auth/reset-password", async (req: Request, res: Response) => {
    try {
      const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!/^[a-f0-9]{64}$/.test(token)) {
        return res.status(400).json({ message: "This reset link is invalid. Please request a new one." });
      }
      if (password.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
      }

      // Claim the token atomically so it can only be used once.
      const claimed = await pool.query(
        `UPDATE password_reset_tokens SET used_at = NOW()
          WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
          RETURNING user_id`,
        [hashToken(token)],
      );
      const userId: string | undefined = claimed.rows[0]?.user_id;
      if (!userId) {
        return res.status(400).json({ message: "This reset link has expired or was already used. Please request a new one." });
      }

      const hashed = await bcrypt.hash(password, 12);
      await pool.query(`UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2`, [hashed, userId]);

      // Invalidate any other outstanding links and sign the account out everywhere.
      await pool.query(`UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`, [userId]);
      await pool.query(`DELETE FROM sessions WHERE sess->>'userId' = $1`, [userId]);

      res.json({ message: "Your password has been reset. Please sign in with your new password." });
    } catch (e: any) {
      console.error("[password-reset] reset-password failed:", e.message);
      res.status(500).json({ message: "Something went wrong. Please try again." });
    }
  });
}
