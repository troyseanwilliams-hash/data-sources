/**
 * Stripe routes — checkout, billing portal, products, subscription.
 *
 * The webhook route lives in server/index.ts because it must be registered
 * BEFORE express.json() so it can receive the raw body for signature
 * verification.
 *
 * Price IDs are resolved from environment variables (set after running
 * scripts/seed-stripe-products.ts):
 *   STRIPE_PRICE_PLUS_MONTHLY
 *   STRIPE_PRICE_PLUS_ANNUAL
 *   STRIPE_PRICE_PRO_MONTHLY
 *   STRIPE_PRICE_PRO_ANNUAL
 */
import type { Express, Request, Response } from "express";
import { z } from "zod";
import { pool } from "./db";
import { isAuthenticated, authStorage } from "./replit_integrations/auth";
import { getUncachableStripeClient } from "./stripeClient";

/**
 * True when a Stripe product belongs to GlidePathway. The Stripe account is shared
 * with other sites, whose products carry metadata.app (e.g. "elitelineup").
 * GlidePathway products either have no app tag or app = "glidepathway".
 */
export function isGlidePathwayProduct(metadata: Record<string, string> | null | undefined): boolean {
  const app = metadata?.app?.trim().toLowerCase();
  return !app || app === "glidepathway";
}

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
 * Resolves a server-trusted Stripe price ID from environment variables.
 * Prices are seeded with scripts/seed-stripe-products.ts and their IDs
 * stored as env vars. This prevents clients from submitting arbitrary price IDs.
 */
function resolvePriceIdFromTier(tier: AllowedTier, interval: Interval): string | null {
  const map: Record<AllowedTier, Record<Interval, string | undefined>> = {
    plus: {
      month: process.env.STRIPE_PRICE_PLUS_MONTHLY,
      year:  process.env.STRIPE_PRICE_PLUS_ANNUAL,
    },
    pro: {
      month: process.env.STRIPE_PRICE_PRO_MONTHLY,
      year:  process.env.STRIPE_PRICE_PRO_ANNUAL,
    },
  };
  return map[tier]?.[interval] ?? null;
}

/**
 * Returns a trusted base URL (scheme + host) for Stripe success/cancel/return
 * links. Prefers APP_DOMAIN or REPLIT_DOMAINS (platform-configured) over the
 * request Host header, which is attacker-controllable through ingress.
 */
export function getTrustedBaseUrl(req: Request): string {
  // Support both deployment environments
  const configured =
    process.env.APP_DOMAIN?.trim() ||
    process.env.REPLIT_DOMAINS?.split(",")[0]?.trim();
  if (configured) return `https://${configured}`;
  // Production must always have a trusted origin configured.
  if (process.env.NODE_ENV === "production") {
    throw new Error("APP_DOMAIN or REPLIT_DOMAINS is not configured; cannot build trusted base URL.");
  }
  const host = req.get("host") ?? "localhost:5000";
  const proto = (req.get("x-forwarded-proto") as string)?.split(",")[0] || req.protocol;
  return `${proto}://${host}`;
}

export function registerStripeRoutes(app: Express) {
  // ── List products + prices directly from the Stripe API ──────────────────
  app.get("/api/stripe/products", async (_req: Request, res: Response) => {
    try {
      const stripe = await getUncachableStripeClient();

      // Fetch all active products with tier metadata
      const productsPage = await stripe.products.list({ active: true, limit: 100 });
      // The Stripe account is shared with other sites (e.g. EliteLineup), so skip any
      // product tagged for a different app.
      const tierProducts = productsPage.data.filter(
        (p) =>
          (p.metadata?.tier === "plus" || p.metadata?.tier === "pro") &&
          isGlidePathwayProduct(p.metadata),
      );

      const result = await Promise.all(
        tierProducts.map(async (product) => {
          const pricesPage = await stripe.prices.list({
            product: product.id,
            active: true,
            limit: 100,
          });
          return {
            id: product.id,
            name: product.name,
            description: product.description,
            tier: product.metadata?.tier ?? null,
            metadata: product.metadata,
            prices: pricesPage.data.map((pr) => ({
              id: pr.id,
              unitAmount: pr.unit_amount,
              currency: pr.currency,
              recurring: pr.recurring,
              metadata: pr.metadata,
            })),
          };
        }),
      );

      res.json({ data: result });
    } catch (e: any) {
      console.error("[stripe/products]", e);
      res.json({ data: [] });
    }
  });

  // ── Current user's active subscription from the Stripe API ───────────────
  app.get("/api/stripe/subscription", isAuthenticated, async (req: any, res: Response) => {
    try {
      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user?.stripeCustomerId) return res.json({ subscription: null });

      const stripe = await getUncachableStripeClient();
      const subs = await stripe.subscriptions.list({
        customer: user.stripeCustomerId,
        status: "active",
        limit: 1,
        expand: ["data.items.data.price.product"],
      });

      // Also check trialing status
      if (subs.data.length === 0) {
        const trialing = await stripe.subscriptions.list({
          customer: user.stripeCustomerId,
          status: "trialing",
          limit: 1,
          expand: ["data.items.data.price.product"],
        });
        if (trialing.data.length === 0) return res.json({ subscription: null });
        subs.data.push(...trialing.data);
      }

      const sub = subs.data[0];
      const item = sub.items.data[0];
      const price = item?.price as any;
      const product = price?.product as any;

      res.json({
        subscription: {
          id: sub.id,
          status: sub.status,
          current_period_end: sub.current_period_end,
          cancel_at_period_end: sub.cancel_at_period_end,
          price_id: price?.id,
          unit_amount: price?.unit_amount,
          currency: price?.currency,
          recurring: price?.recurring,
          product_id: product?.id,
          product_name: product?.name,
          tier: product?.metadata?.tier ?? null,
        },
      });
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

      const priceId = resolvePriceIdFromTier(tier, interval);
      if (!priceId) {
        return res.status(503).json({
          message:
            "Pricing isn't configured yet. Set STRIPE_PRICE_PLUS_MONTHLY, STRIPE_PRICE_PLUS_ANNUAL, STRIPE_PRICE_PRO_MONTHLY, and STRIPE_PRICE_PRO_ANNUAL environment variables after running scripts/seed-stripe-products.ts.",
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

  // ── Create Stripe Billing Portal session for managing subscription ────────
  app.post("/api/stripe/portal", isAuthenticated, async (req: any, res: Response) => {
    try {
      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const stripe = await getUncachableStripeClient();

      // Auto-create a Stripe customer if one doesn't exist yet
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

      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${baseUrl}/pricing`,
      });
      res.json({ url: session.url });
    } catch (e: any) {
      console.error("[stripe/portal]", e);
      res.status(500).json({ message: e.message ?? "Could not open billing portal." });
    }
  });
}
