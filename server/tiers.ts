/**
 * T001 — Tier Enforcement System
 *
 * Single source of truth for what each tier can access.
 * All gating logic across the app flows through this file.
 */

import type { RequestHandler } from "express";
import { authStorage } from "./replit_integrations/auth";
import { pool } from "./db";

// ─── Tier definitions ────────────────────────────────────────────────────────

export type Tier = "free" | "plus" | "pro";

export const TIER_RANK: Record<Tier, number> = {
  free: 0,
  plus: 1,
  pro: 2,
};

/** Returns true if the user's tier meets the minimum required tier. */
export function tierAtLeast(userTier: string | null | undefined, required: Tier): boolean {
  const rank = TIER_RANK[(userTier as Tier) ?? "free"] ?? 0;
  return rank >= TIER_RANK[required];
}

// ─── Per-tier feature flags ───────────────────────────────────────────────────

export const TIER_FEATURES = {
  free: {
    maxPortfolios: 1,
    maxHoldingsPerPortfolio: 10,
    aiPortfolioAnalysis: false,
    advancedPlanning: false,       // inflation, healthcare, tax modeling
    whatIfScenarios: false,
    monteCarlo: false,
    withdrawalPlanner: false,
    spousalCoordination: false,
    aiChat: false,
    pdfExport: false,
  },
  plus: {
    maxPortfolios: Infinity,
    maxHoldingsPerPortfolio: Infinity,
    aiPortfolioAnalysis: true,
    advancedPlanning: true,
    whatIfScenarios: false,
    monteCarlo: false,
    withdrawalPlanner: false,
    spousalCoordination: false,
    aiChat: false,
    pdfExport: true,
  },
  pro: {
    maxPortfolios: Infinity,
    maxHoldingsPerPortfolio: Infinity,
    aiPortfolioAnalysis: true,
    advancedPlanning: true,
    whatIfScenarios: true,
    monteCarlo: true,
    withdrawalPlanner: true,
    spousalCoordination: true,
    aiChat: true,
    pdfExport: true,
  },
} as const satisfies Record<Tier, object>;

export type TierFeatures = typeof TIER_FEATURES[Tier];

export function getFeaturesForTier(tier: string | null | undefined): TierFeatures {
  const t = (tier as Tier) ?? "free";
  return TIER_FEATURES[t] ?? TIER_FEATURES.free;
}

/**
 * Returns the tier ("plus" or "pro") granted by an active Stripe subscription
 * for the given Stripe customer ID, by joining synced Stripe data:
 *   subscriptions → subscription_items → prices → products (tier metadata).
 *
 * Returns null if no active subscription exists, the schema isn't ready,
 * or the product metadata doesn't contain a recognized tier.
 */
export async function getStripeTier(stripeCustomerId: string | null | undefined): Promise<Tier | null> {
  if (!stripeCustomerId) return null;
  try {
    const result = await pool.query(
      `SELECT p.metadata->>'tier' AS tier
         FROM stripe.subscriptions s
         JOIN stripe.subscription_items si ON si.subscription = s.id
         JOIN stripe.prices pr ON pr.id = si.price
         JOIN stripe.products p  ON p.id  = pr.product
        WHERE s.customer = $1
          AND s.status IN ('active','trialing')
        ORDER BY CASE p.metadata->>'tier'
                   WHEN 'pro'  THEN 0
                   WHEN 'plus' THEN 1
                   ELSE 2
                 END
        LIMIT 1`,
      [stripeCustomerId],
    );
    const tier = result.rows[0]?.tier as string | undefined;
    if (tier === "plus" || tier === "pro") return tier;
    return null;
  } catch {
    // Stripe schema may not be initialized yet (cold boot, sync still running)
    return null;
  }
}

/**
 * Returns the user's effective tier — the highest of:
 *   • baseTier (manually set, e.g. admin override)
 *   • trialTier if a 7-day trial is active
 *   • stripeTier if an active Stripe subscription exists
 */
export async function getEffectiveTier(user: any): Promise<Tier> {
  const baseTier = (user?.tier as Tier) ?? "free";
  const trialTier = user?.trialTier as Tier | null | undefined;
  const trialEndsAt = user?.trialEndsAt ? new Date(user.trialEndsAt) : null;
  const trialActive = !!trialTier && !!trialEndsAt && trialEndsAt.getTime() > Date.now();
  const trialEffective: Tier | null = trialActive ? trialTier! : null;

  const stripeTier = await getStripeTier(user?.stripeCustomerId);

  const candidates: Tier[] = [baseTier];
  if (trialEffective) candidates.push(trialEffective);
  if (stripeTier) candidates.push(stripeTier);

  return candidates.reduce<Tier>(
    (max, t) => (TIER_RANK[t] > TIER_RANK[max] ? t : max),
    "free",
  );
}

// ─── Middleware helpers ───────────────────────────────────────────────────────

/**
 * Attaches the full user object (including tier) to req.user.
 * Must be used AFTER isAuthenticated, which sets req.user.claims.sub.
 */
export const attachUser: RequestHandler = async (req, res, next) => {
  try {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await authStorage.getUser(userId);
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    (req as any).fullUser = user;
    next();
  } catch (e) {
    next(e);
  }
};

/**
 * Factory: returns Express middleware that rejects requests from users
 * whose tier is below the required minimum.
 *
 * Usage:
 *   app.post("/api/portfolios/:id/analyze", isAuthenticated, requireTier("plus"), handler)
 */
export function requireTier(minTier: Tier): RequestHandler {
  return async (req, res, next) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const user = await authStorage.getUser(userId);
      const effectiveTier = await getEffectiveTier(user);

      if (!tierAtLeast(effectiveTier, minTier)) {
        return res.status(403).json({
          message: "Upgrade required",
          requiredTier: minTier,
          currentTier: effectiveTier,
          upgradeUrl: "/pricing",
        });
      }

      // Attach full user for downstream handlers
      (req as any).fullUser = user;
      next();
    } catch (e) {
      next(e);
    }
  };
}

/**
 * Middleware: enforces free-tier portfolio count limit.
 * Attach to POST /api/portfolios.
 */
export const enforceFreePortfolioLimit: RequestHandler = async (req, res, next) => {
  try {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const user = await authStorage.getUser(userId);
    const features = getFeaturesForTier(await getEffectiveTier(user));

    if (features.maxPortfolios === Infinity) return next();

    const { storage } = await import("./storage");
    const existing = await storage.getPortfolios(userId);

    if (existing.length >= features.maxPortfolios) {
      return res.status(403).json({
        message: `Free accounts are limited to ${features.maxPortfolios} portfolio. Upgrade to Plus for unlimited portfolios.`,
        limitReached: "portfolios",
        limit: features.maxPortfolios,
        current: existing.length,
        requiredTier: "plus",
        upgradeUrl: "/pricing",
      });
    }

    next();
  } catch (e) {
    next(e);
  }
};

/**
 * Middleware: enforces free-tier holdings-per-portfolio limit.
 * Attach to POST /api/portfolios/:id/holdings.
 * Requires :id param on the route.
 */
export const enforceFreeHoldingsLimit: RequestHandler = async (req, res, next) => {
  try {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const user = await authStorage.getUser(userId);
    const features = getFeaturesForTier(await getEffectiveTier(user));

    if (features.maxHoldingsPerPortfolio === Infinity) return next();

    const portfolioId = Number(req.params.id);
    const { storage } = await import("./storage");
    const holdings = await storage.getHoldings(portfolioId);

    if (holdings.length >= features.maxHoldingsPerPortfolio) {
      return res.status(403).json({
        message: `Free accounts are limited to ${features.maxHoldingsPerPortfolio} holdings per portfolio. Upgrade to Plus for unlimited holdings.`,
        limitReached: "holdings",
        limit: features.maxHoldingsPerPortfolio,
        current: holdings.length,
        requiredTier: "plus",
        upgradeUrl: "/pricing",
      });
    }

    next();
  } catch (e) {
    next(e);
  }
};
