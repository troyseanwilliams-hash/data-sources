/**
 * Stripe routes — checkout, billing portal, products, subscription.
 *
 * The webhook route lives in server/index.ts because it must be registered
 * BEFORE express.json() so it can receive the raw body for signature
 * verification.
 */
import type { Express, Request, Response } from "express";
import { z } from "zod";
import { pool } from "./db";
import { isAuthenticated, authStorage } from "./replit_integrations/auth";
import { getUncachableStripeClient } from "./stripeClient";

type Interval = "month" | "year";
type AllowedTier = "plus" | "pro";

/** Strict checkout body — extra keys (e.g. an attacker-supplied `priceId`) are rejected. */
const CheckoutBodySchema = z
  .object({
    tier: z.enum(["plus", "pro"]),
    interval: z.enum(["month", "year"]),
  })
  .strict();

/**
 * Resolves a server-trusted Stripe price ID from a (tier, interval) pair by
 * looking it up in the synced Stripe schema. Refuses anything not tied to a
 * recognized tier in product metadata. This prevents clients from submitting
 * arbitrary price IDs (price tampering).
 */
async function resolvePriceIdFromTier(
  tier: AllowedTier,
  interval: Interval,
): Promise<string | null> {
  const result = await pool.query(
    `SELECT pr.id
       FROM stripe.prices pr
       JOIN stripe.products p ON p.id = pr.product
      WHERE p.active = true
        AND pr.active = true
        AND p.metadata->>'tier' = $1
        AND pr.recurring->>'interval' = $2
      ORDER BY pr.created DESC NULLS LAST
      LIMIT 1`,
    [tier, interval],
  );
  return result.rows[0]?.id ?? null;
}

/**
 * Returns a trusted base URL (scheme + host) for Stripe success/cancel/return
 * links. Prefers REPLIT_DOMAINS (configured by the platform) over the request
 * Host header, which is attacker-controllable through ingress.
 */
function getTrustedBaseUrl(req: Request): string {
  const configured = process.env.REPLIT_DOMAINS?.split(",")[0]?.trim();
  if (configured) return `https://${configured}`;
  // Production must always have a trusted origin configured — never fall back
  // to the attacker-controllable Host header in deployed environments.
  if (process.env.NODE_ENV === "production") {
    throw new Error("REPLIT_DOMAINS is not configured; cannot build trusted base URL.");
  }
  const host = req.get("host") ?? "localhost:5000";
  const proto = (req.get("x-forwarded-proto") as string)?.split(",")[0] || req.protocol;
  return `${proto}://${host}`;
}

export function registerStripeRoutes(app: Express) {
  // ── List products + prices from synced Stripe schema ─────────────────────
  app.get("/api/stripe/products", async (_req: Request, res: Response) => {
    try {
      // Use the most recently created product per tier to avoid stale records
      // from a previous Stripe account remaining in the synced schema.
      const rows = await pool.query(`
        WITH latest_per_tier AS (
          SELECT DISTINCT ON (metadata->>'tier')
            id, name, description, metadata
          FROM stripe.products
          WHERE active = true
            AND metadata->>'tier' IN ('plus','pro')
          ORDER BY metadata->>'tier', created DESC NULLS LAST
        )
        SELECT
          p.id          AS product_id,
          p.name        AS product_name,
          p.description AS product_description,
          p.metadata    AS product_metadata,
          pr.id         AS price_id,
          pr.unit_amount,
          pr.currency,
          pr.recurring,
          pr.metadata   AS price_metadata
        FROM latest_per_tier p
        LEFT JOIN stripe.prices pr
               ON pr.product = p.id AND pr.active = true
        ORDER BY p.id, pr.unit_amount
      `);
      const productsMap = new Map<string, any>();
      for (const r of rows.rows) {
        if (!productsMap.has(r.product_id)) {
          productsMap.set(r.product_id, {
            id: r.product_id,
            name: r.product_name,
            description: r.product_description,
            tier: r.product_metadata?.tier ?? null,
            metadata: r.product_metadata,
            prices: [],
          });
        }
        if (r.price_id) {
          productsMap.get(r.product_id).prices.push({
            id: r.price_id,
            unitAmount: r.unit_amount,
            currency: r.currency,
            recurring: r.recurring,
            metadata: r.price_metadata,
          });
        }
      }
      res.json({ data: Array.from(productsMap.values()) });
    } catch (e: any) {
      console.error("[stripe/products]", e);
      res.json({ data: [] });
    }
  });

  // ── Current user's active subscription (read from synced schema) ─────────
  app.get("/api/stripe/subscription", isAuthenticated, async (req: any, res: Response) => {
    try {
      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user?.stripeCustomerId) return res.json({ subscription: null });

      const result = await pool.query(
        `SELECT s.id, s.status, s.current_period_end, s.cancel_at_period_end,
                pr.id AS price_id, pr.unit_amount, pr.currency, pr.recurring,
                p.id AS product_id, p.name AS product_name,
                p.metadata->>'tier' AS tier
           FROM stripe.subscriptions s
           JOIN stripe.subscription_items si ON si.subscription = s.id
           JOIN stripe.prices pr ON pr.id = si.price
           JOIN stripe.products p ON p.id = pr.product
          WHERE s.customer = $1
            AND s.status IN ('active','trialing','past_due')
          ORDER BY s.created DESC NULLS LAST
          LIMIT 1`,
        [user.stripeCustomerId],
      );
      res.json({ subscription: result.rows[0] || null });
    } catch (e: any) {
      console.error("[stripe/subscription]", e);
      res.json({ subscription: null });
    }
  });

  // ── Create Stripe Checkout session for a (tier, interval) ────────────────
  app.post("/api/stripe/checkout", isAuthenticated, async (req: any, res: Response) => {
    try {
      const parsed = CheckoutBodySchema.safeParse(req.body);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return res.status(400).json({
          message: issue?.message ?? "Invalid request body",
          path: issue?.path,
        });
      }
      const { tier, interval } = parsed.data;

      const priceId = await resolvePriceIdFromTier(tier, interval);
      if (!priceId) {
        return res.status(503).json({
          message: "Pricing isn't ready yet. Please try again in a moment.",
        });
      }

      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const stripe = await getUncachableStripeClient();

      // Create Stripe customer if missing
      let customerId = (user as any).stripeCustomerId as string | null;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email ?? undefined,
          name: [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
          metadata: { userId: user.id },
        });
        customerId = customer.id;
        await pool.query(
          `UPDATE users SET stripe_customer_id = $1, updated_at = NOW() WHERE id = $2`,
          [customerId, user.id],
        );
      }

      const baseUrl = getTrustedBaseUrl(req);

      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: "subscription",
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        allow_promotion_codes: true,
        success_url: `${baseUrl}/pricing?upgraded=1&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/pricing?cancelled=1`,
        metadata: { userId: user.id, tier, interval },
      });

      res.json({ url: session.url });
    } catch (e: any) {
      console.error("[stripe/checkout]", e);
      res.status(500).json({ message: e.message ?? "Could not start checkout." });
    }
  });

  // ── Create Stripe Billing Portal session for managing subscription ───────
  app.post("/api/stripe/portal", isAuthenticated, async (req: any, res: Response) => {
    try {
      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user?.stripeCustomerId) {
        return res.status(400).json({ message: "No Stripe customer for this user." });
      }

      const stripe = await getUncachableStripeClient();
      const baseUrl = getTrustedBaseUrl(req);

      const session = await stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: `${baseUrl}/pricing`,
      });
      res.json({ url: session.url });
    } catch (e: any) {
      console.error("[stripe/portal]", e);
      res.status(500).json({ message: e.message ?? "Could not open billing portal." });
    }
  });
}
