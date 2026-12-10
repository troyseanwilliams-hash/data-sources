import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { initCronJobs } from "./cron";
import { pool } from "./db";
import { registerInboundEmail } from "./inboundEmail";
import { registerCartChain } from "./cartChain";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// ── Handle a verified Stripe event and sync tier to the users table ──────────
async function handleStripeEvent(event: any) {
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const sub = event.data.object;
      if (!sub.customer) break;

      // Resolve tier from the first subscription item's product metadata
      let tier: string | null = null;
      let otherApp = false;
      try {
        const { getUncachableStripeClient } = await import("./stripeClient");
        const stripe = await getUncachableStripeClient();
        if (sub.items?.data?.length > 0) {
          const priceId = sub.items.data[0].price?.id;
          if (priceId) {
            const price = await stripe.prices.retrieve(priceId, { expand: ["product"] });
            const product = price.product as any;
            // Ignore products that belong to another site on the shared Stripe account.
            const app = product?.metadata?.app?.trim().toLowerCase();
            otherApp = !!app && app !== "glidepathway";
            tier = product?.metadata?.tier ?? null;
          }
        }
      } catch (err: any) {
        console.error("[stripe/webhook] failed to resolve tier:", err.message);
      }

      if (otherApp) {
        log(`[stripe/webhook] ${event.type}: ignored (product belongs to another app)`, "stripe");
        break;
      }

      const isActive = ["active", "trialing"].includes(sub.status);
      if (isActive && (tier === "plus" || tier === "pro")) {
        await pool.query(
          `UPDATE users SET stripe_tier = $1, stripe_subscription_id = $2, updated_at = NOW() WHERE stripe_customer_id = $3`,
          [tier, sub.id, sub.customer],
        );
        log(`[stripe/webhook] ${event.type}: customer=${sub.customer} → tier=${tier}`, "stripe");
      } else {
        await pool.query(
          `UPDATE users SET stripe_tier = NULL, stripe_subscription_id = NULL, updated_at = NOW() WHERE stripe_customer_id = $1`,
          [sub.customer],
        );
        log(`[stripe/webhook] ${event.type}: customer=${sub.customer} → cleared (status=${sub.status})`, "stripe");
      }
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      if (!sub.customer) break;
      await pool.query(
        `UPDATE users SET stripe_tier = NULL, stripe_subscription_id = NULL, updated_at = NOW() WHERE stripe_customer_id = $1`,
        [sub.customer],
      );
      log(`[stripe/webhook] subscription deleted: customer=${sub.customer}`, "stripe");
      break;
    }
    default:
      // Unhandled events are fine — just log and return 200
      break;
  }
}

// ── Stripe webhook — MUST be registered BEFORE express.json() so the raw
// body is preserved for signature verification.
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response) => {
    const signature = req.headers["stripe-signature"];
    if (!signature) return res.status(400).json({ error: "Missing stripe-signature" });
    if (!Buffer.isBuffer(req.body)) {
      console.error("[stripe/webhook] req.body is not a Buffer — express.json() parsed it first.");
      return res.status(500).json({ error: "Webhook configuration error" });
    }
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error("[stripe/webhook] STRIPE_WEBHOOK_SECRET env var not set");
      return res.status(500).json({ error: "Webhook not configured" });
    }
    try {
      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();
      const sig = Array.isArray(signature) ? signature[0] : signature;
      const event = stripe.webhooks.constructEvent(req.body as Buffer, sig, webhookSecret);
      await handleStripeEvent(event);
      res.status(200).json({ received: true });
    } catch (err: any) {
      console.error("[stripe/webhook]", err.message);
      res.status(400).json({ error: "Webhook processing error: " + err.message });
    }
  },
);

// ── Resend inbound email webhook (raw body for signature check) ─────────────
registerInboundEmail(app);
registerCartChain(app);

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  // Seed the admin password from the Deployment secret, never from source code.
  const { authStorage } = await import("./replit_integrations/auth/storage");
  if (process.env.NODE_ENV === "production") {
    const adminSeedPassword = process.env.ADMIN_SEED_PASSWORD;
    if (!adminSeedPassword) {
      throw new Error("ADMIN_SEED_PASSWORD must be configured in production.");
    }

    const passwordUpdated = await authStorage.setPasswordIfDifferent(
      "54853903",
      adminSeedPassword,
    );
    if (passwordUpdated) {
      console.log("[seed] Admin password synchronized from ADMIN_SEED_PASSWORD.");
    }
  } else {
    console.log("[seed] Admin password synchronization is limited to production.");
  }

  const adminUser = await authStorage.getUser("54853903");
  if (adminUser && adminUser.tier !== "pro") {
    await authStorage.upsertUser({ id: "54853903", tier: "pro" });
    console.log(`[seed] Admin tier set to pro for troy.sean.williams@gmail.com`);
  }

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
      initCronJobs();
    },
  );
})();
