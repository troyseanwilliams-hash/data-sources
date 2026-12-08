// PATCH endpoints so users can edit existing Assets and Debts.
// Ownership is enforced inside the UPDATE itself (id AND userId), so one user can never touch another's rows.
import type { Express, RequestHandler } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { assets, debts, insertAssetSchema, insertDebtSchema } from "@shared/schema";

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function registerAssetDebtEditRoutes(app: Express, isAuthenticated: RequestHandler) {
  app.patch("/api/assets/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (id === null) return res.status(400).json({ message: "Invalid asset id" });
      const data = insertAssetSchema.partial().parse(req.body ?? {});
      if (Object.keys(data).length === 0) return res.status(400).json({ message: "Nothing to update" });
      const [row] = await db
        .update(assets)
        .set(data)
        .where(and(eq(assets.id, id), eq(assets.userId, req.user.claims.sub)))
        .returning();
      if (!row) return res.status(404).json({ message: "Asset not found" });
      res.json(row);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/debts/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseId(req.params.id);
      if (id === null) return res.status(400).json({ message: "Invalid debt id" });
      const data = insertDebtSchema.partial().parse(req.body ?? {});
      if (Object.keys(data).length === 0) return res.status(400).json({ message: "Nothing to update" });
      const [row] = await db
        .update(debts)
        .set(data)
        .where(and(eq(debts.id, id), eq(debts.userId, req.user.claims.sub)))
        .returning();
      if (!row) return res.status(404).json({ message: "Debt not found" });
      res.json(row);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });
}
