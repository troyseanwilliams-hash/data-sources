/**
 * Admin gating — used to restrict features that are still being rolled out
 * (currently: the Watchlist/Signals monitoring feature) to admin accounts only.
 *
 * Kept separate from tiers.ts since this isn't a subscription/billing concept —
 * it's a temporary rollout gate. Loosen or remove once the feature ships broadly.
 */

import type { RequestHandler } from "express";
import { authStorage } from "./replit_integrations/auth";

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
