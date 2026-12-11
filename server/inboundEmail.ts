/**
 * Inbound email forwarding via Resend Receiving.
 *
 * Mail sent to any address @glidepathway.com is received by Resend (MX record
 * receive.forge.rmta.net). Resend then calls this webhook with an
 * `email.received` event; we fetch the message and re-send it to FORWARD_TO,
 * so your personal Gmail address never appears in public DNS.
 *
 * Secrets (set in the Replit deployment):
 *   RESEND_API_KEY          Resend API key with FULL access (receiving needs read access)
 *   RESEND_WEBHOOK_SECRET   signing secret of the Resend webhook ("whsec_...")
 *   FORWARD_TO              where to forward, e.g. troy.sean.williams@gmail.com
 *   INBOUND_FROM            optional sender, default "GlidePathway Inbox <inbox@glidepathway.com>"
 *
 * Webhook URL to register in Resend (event: email.received):
 *   https://glidepathway.com/api/resend/inbound
 */

import express, { type Express, type Request, type Response } from "express";
import crypto from "crypto";

const API = "https://api.resend.com";
const MAX_ATTACHMENT_BYTES = 30 * 1024 * 1024; // stay under Resend's 40 MB message cap
const seen = new Map<string, number>(); // svix-id -> time, to ignore Resend retries

function verifySignature(raw: Buffer, headers: Request["headers"], secret: string): boolean {
  const id = headers["svix-id"];
  const ts = headers["svix-timestamp"];
  const sigHeader = headers["svix-signature"];
  if (typeof id !== "string" || typeof ts !== "string" || typeof sigHeader !== "string") return false;

  // Reject events older/newer than 5 minutes (replay protection).
  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!Number.isFinite(age) || age > 300) return false;

  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = crypto.createHmac("sha256", key).update(`${id}.${ts}.${raw.toString("utf8")}`).digest();

  // Header holds space-separated "v1,<base64>" entries.
  return sigHeader.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    const given = Buffer.from(sig, "base64");
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
}

async function resendGet(path: string): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`GET ${path} failed: HTTP ${res.status} ${await res.text().catch(() => "")}`);
  return res.json();
}

async function loadAttachments(emailId: string): Promise<any[]> {
  const list = await resendGet(`/emails/receiving/${emailId}/attachments`);
  const items: any[] = list?.data ?? [];
  const out: any[] = [];
  let total = 0;
  for (const a of items) {
    if (!a?.download_url) continue;
    const res = await fetch(a.download_url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) continue;
    const buf = Buffer.from(await res.arrayBuffer());
    total += buf.length;
    if (total > MAX_ATTACHMENT_BYTES) {
      console.warn(`[inbound] attachments for ${emailId} exceed 30 MB; the rest were skipped`);
      break;
    }
    out.push({
      filename: a.filename || "attachment",
      content: buf.toString("base64"),
      content_type: a.content_type || undefined,
      content_id: a.content_id ? String(a.content_id).replace(/^<|>$/g, "") : undefined,
    });
  }
  return out;
}

async function forwardEmail(emailId: string): Promise<void> {
  const forwardTo = process.env.FORWARD_TO;
  const from = process.env.INBOUND_FROM || "GlidePathway Inbox <inbox@glidepathway.com>";
  if (!forwardTo) throw new Error("FORWARD_TO is not set");

  const email = await resendGet(`/emails/receiving/${emailId}?html_format=cid`);
  const sender: string = email.from || "";

  // Never forward our own forwards (prevents mail loops).
  if (sender.toLowerCase().includes(from.replace(/.*</, "").replace(/>.*/, "").toLowerCase())) return;

  const attachments = email.attachments?.length ? await loadAttachments(emailId) : [];
  const toLine = (email.to || []).join(", ");
  const banner = `Received for ${toLine} from ${sender}`;

  const res = await fetch(`${API}/emails`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `fwd-${emailId}`,
    },
    body: JSON.stringify({
      from,
      to: [forwardTo],
      reply_to: sender ? [sender] : undefined, // hitting Reply in Gmail answers the original sender
      subject: email.subject || "(no subject)",
      text: `${banner}\n\n${email.text || ""}`,
      html: email.html
        ? `<p style="color:#666;font-size:12px">${banner.replace(/</g, "&lt;")}</p>${email.html}`
        : undefined,
      attachments: attachments.length ? attachments : undefined,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`forward send failed: HTTP ${res.status} ${await res.text().catch(() => "")}`);
}

/** Domains this app forwards for (INBOUND_DOMAINS, comma list; default glidepathway.com). */
export function isForOurDomain(to: unknown): boolean {
  const domains = (process.env.INBOUND_DOMAINS || "glidepathway.com")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  const list = Array.isArray(to) ? to : [];
  return list.some((raw) => {
    const m = String(raw).match(/<([^>]+)>/);
    const addr = (m ? m[1] : String(raw)).trim().toLowerCase();
    return domains.includes(addr.split("@")[1] || "");
  });
}

export function registerInboundEmail(app: Express) {
  // Raw body is needed for signature verification, so this route is registered
  // before express.json() in index.ts.
  app.post("/api/resend/inbound", express.raw({ type: "*/*", limit: "1mb" }), async (req: Request, res: Response) => {
    const secret = process.env.RESEND_WEBHOOK_SECRET;
    if (!secret || !process.env.RESEND_API_KEY) {
      console.error("[inbound] RESEND_WEBHOOK_SECRET or RESEND_API_KEY not set");
      return res.status(500).json({ error: "Inbound email not configured" });
    }
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from("");
    if (!verifySignature(raw, req.headers, secret)) return res.status(401).json({ error: "Bad signature" });

    const msgId = String(req.headers["svix-id"]);
    if (seen.has(msgId)) return res.status(200).json({ received: true, duplicate: true });

    let event: any;
    try {
      event = JSON.parse(raw.toString("utf8"));
    } catch {
      return res.status(400).json({ error: "Invalid JSON" });
    }
    if (event?.type !== "email.received" || !event?.data?.email_id) return res.status(200).json({ ignored: true });

    // Resend sends every received email on the account to every webhook, so
    // only handle mail addressed to our own domain(s). Other sites (e.g.
    // freshandsaltprints.com) forward their own mail.
    if (!isForOurDomain(event.data.to)) return res.status(200).json({ ignored: true, reason: "other domain" });

    try {
      await forwardEmail(event.data.email_id);
      seen.set(msgId, Date.now());
      for (const [k, t] of seen) if (Date.now() - t > 24 * 3600_000) seen.delete(k);
      res.status(200).json({ forwarded: true });
    } catch (err: any) {
      console.error("[inbound]", err.message);
      res.status(500).json({ error: "Forward failed" }); // Resend retries on non-2xx
    }
  });
}
