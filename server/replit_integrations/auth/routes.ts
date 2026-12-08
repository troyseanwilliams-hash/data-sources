import type { Express } from "express";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { users } from "@shared/models/auth";
import { db } from "../../db";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";

export function registerUserEndpoint(app: Express): void {
  app.get("/api/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const { password: _, ...safeUser } = user;
      res.json(safeUser);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
}

export function registerAuthRoutes(app: Express): void {
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      if (!user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      res.set("Cache-Control", "no-store, no-cache, must-revalidate");
      const { password: _, ...safeUser } = user;
      res.json(safeUser);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
}

// Welcome step after sign-up (client/src/pages/Welcome.tsx). Saves contact details and
// opt-ins and marks the welcome step done so the user moves on to the intake wizard.
const WelcomeSchema = z.object({
  salutation: z.string().trim().max(20).optional().default(""),
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  mobilePhone: z.string().trim().max(30).optional().default(""),
  smsOptIn: z.boolean().optional().default(false),
  emailOptIn: z.boolean().optional().default(false),
});

export function registerWelcomeEndpoint(app: Express): void {
  app.post("/api/welcome", isAuthenticated, async (req: any, res) => {
    try {
      const parsed = WelcomeSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Please check the form." });
      }
      const data = parsed.data;
      const userId = req.user.claims.sub;

      const existing = await authStorage.getUserByEmail(data.email);
      if (existing && existing.id !== userId) {
        return res.status(409).json({ message: "That email is already used by another account." });
      }

      const [updated] = await db
        .update(users)
        .set({
          salutation: data.salutation || null,
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          mobilePhone: data.mobilePhone || null,
          smsOptIn: data.smsOptIn && !!data.mobilePhone,
          emailOptIn: data.emailOptIn,
          welcomeCompleted: true,
          updatedAt: new Date(),
        } as any)
        .where(eq(users.id, userId))
        .returning();
      if (!updated) return res.status(401).json({ message: "Unauthorized" });

      res.set("Cache-Control", "no-store");
      const { password: _, ...safeUser } = updated;
      res.json(safeUser);
    } catch (error) {
      console.error("Error saving welcome form:", error);
      res.status(500).json({ message: "Could not save your details. Please try again." });
    }
  });
}
