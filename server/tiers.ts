/**
 * T001 — Tier Enforcement System
 *
 * Single source of truth for what each tier can access.
 * All gating logic across the app flows through this file.
 */

import type { RequestHandler } from "express";
import { authStorage } from "./replit_integrations/auth";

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
 * Returns the user's effective tier, accounting for an active 7-day free trial.
 * If a trial is active and grants a higher tier than the user's base tier, the
 * trial tier is returned. Otherwise the base tier (defaulting to "free") wins.
 */
export function getEffectiveTier(user: any): Tier {
  const baseTier = (user?.tier as Tier) ?? "free";
  const trialTier = user?.trialTier as Tier | null | undefined;
  const trialEndsAt = user?.trialEndsAt ? new Date(user.trialEndsAt) : null;
  const trialActive = !!trialTier && !!trialEndsAt && trialEndsAt.getTime() > Date.now();
  if (!trialActive) return baseTier;
  return TIER_RANK[trialTier!] > TIER_RANK[baseTier] ? trialTier! : baseTier;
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
      const effectiveTier = getEffectiveTier(user);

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
    const features = getFeaturesForTier(getEffectiveTier(user));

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
    const features = getFeaturesForTier(getEffectiveTier(user));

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
