/**
 * Admin + Signals-feature access gating.
 *
 * requireAdmin: rejects any request whose user isn't flagged is_admin in the DB.
 * Used for genuinely admin-only tooling.
 *
 * requireSignalsAccess: the ROUTE-level gate for the Watchlist/Signals feature.
 * Admins always pass (support/testing access regardless of billing). Once
 * SIGNALS_PRO_GATE_ENABLED is flipped on, every authenticated user passes this
 * gate — free-tier users get a lighter version of the feature (core SMA/RSI/
 * cost-basis rules + MACD, capped watchlist), Pro subscribers get the full
 * indicator suite. Which indicators/limits actually apply is decided per-request
 * by getSignalsTier() + applyTierCaps() below, not by this middleware. Until the
 * flag is flipped, this stays admin-only preview, matching the original rollout.
 */

import type { RequestHandler } from "express";
import { authStorage } from "./replit_integrations/auth";
import { getEffectiveTier } from "./tiers";

/** Middleware: rejects any request whose user isn't flagged is_admin in the DB. */
export const requireAdmin: RequestHandler = async (req, res, next) => {
  try {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const user = await authStorage.getUser(userId);
    if (!user || !(user as any).isAdmin) {
      return res.status(403).json({ message: "This feature is currently limited to admin accounts." });
    }

    (req as any).fullUser = user;
    next();
  } catch (e) {
    next(e);
  }
};

/**
 * Feature-launch flag for the Signals paid tier. Set SIGNALS_PRO_GATE_ENABLED=true
 * in the environment to launch Signals broadly — free tier for everyone, Pro tier
 * unlocks the rest — once the feature is ready.
 */
export const SIGNALS_PRO_GATE_ENABLED = process.env.SIGNALS_PRO_GATE_ENABLED === "true";

/**
 * Middleware: grants ROUTE access to the Watchlist/Signals feature.
 *   - Admins always pass.
 *   - When SIGNALS_PRO_GATE_ENABLED is true, every authenticated user passes —
 *     free vs Pro capability is decided downstream via getSignalsTier().
 *   - Otherwise, non-admins are rejected — today's admin-only preview behavior.
 */
export const requireSignalsAccess: RequestHandler = async (req, res, next) => {
  try {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const user = await authStorage.getUser(userId);
    if (!user) return res.status(401).json({ message: "Unauthorized" });

    if ((user as any).isAdmin || SIGNALS_PRO_GATE_ENABLED) {
      (req as any).fullUser = user;
      return next();
    }

    return res.status(403).json({ message: "This feature is currently limited to admin accounts." });
  } catch (e) {
    next(e);
  }
};

// ─── Free vs Pro capability tiering within Signals ───────────────────────────

export type SignalsTier = "free" | "pro";

/** Free tier's watchlist cap; Pro is unlimited (null). */
export const SIGNALS_TIER_LIMITS: Record<SignalsTier, { watchlistLimit: number | null }> = {
  free: { watchlistLimit: 3 },
  pro: { watchlistLimit: null },
};

/**
 * A user's capability tier *within* Signals (separate from route access above).
 * Admins get full "pro" capability for testing. Everyone else is "pro" only if
 * SIGNALS_PRO_GATE_ENABLED is on AND they hold an effective Pro subscription;
 * otherwise "free". Note: while the gate is off, non-admins can't reach the
 * routes at all (see requireSignalsAccess), so this only matters once launched.
 */
export async function getSignalsTier(user: any): Promise<SignalsTier> {
  if (user?.isAdmin) return "pro";
  if (SIGNALS_PRO_GATE_ENABLED) {
    const effectiveTier = await getEffectiveTier(user);
    if (effectiveTier === "pro") return "pro";
  }
  return "free";
}

/**
 * Caps a user's stored SignalSettings down to what their tier is allowed to use,
 * WITHOUT mutating what's saved in the database — a free user can leave Bollinger/
 * Volume/ATR/ADX toggled on in their settings, it just won't be evaluated until
 * they upgrade, at which point it activates automatically with no re-configuration.
 * MACD is available on both tiers per the free-tier plan; only Bollinger, volume
 * confirmation, the ATR trailing stop, and the ADX trend filter are Pro-only.
 */
export function applyTierCaps<T extends Record<string, any>>(settings: T, tier: SignalsTier): T {
  if (tier === "pro") return settings;
  return {
    ...settings,
    bollingerEnabled: false,
    volumeConfirmationEnabled: false,
    atrStopEnabled: false,
    adxFilterEnabled: false,
  };
}
