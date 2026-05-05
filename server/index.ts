import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { initCronJobs } from "./cron";
import { authStorage } from "./replit_integrations/auth/storage";
import { getStripeSync } from "./stripeClient";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// ── Stripe webhook — MUST be registered BEFORE express.json() so the raw
// body is preserved for signature verification by stripe-replit-sync.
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
    try {
      const sync = await getStripeSync();
      const sig = Array.isArray(signature) ? signature[0] : signature;
      await sync.processWebhook(req.body as Buffer, sig);
      res.status(200).json({ received: true });
    } catch (err: any) {
      console.error("[stripe/webhook]", err.message);
      res.status(400).json({ error: "Webhook processing error" });
    }
  },
);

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

async function initStripe() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.warn("[stripe] DATABASE_URL missing — skipping Stripe init.");
    return;
  }
  try {
    const { runMigrations } = await import("stripe-replit-sync");
    await runMigrations({ databaseUrl });
    log("Stripe schema ready", "stripe");

    const sync = await getStripeSync();
    const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
    if (domain) {
      const result = await sync.findOrCreateManagedWebhook(`https://${domain}/api/stripe/webhook`);
      log(`Webhook configured: ${result?.webhook?.url ?? "ok"}`, "stripe");
    }

    sync
      .syncBackfill()
      .then(() => log("Backfill complete", "stripe"))
      .catch((err: any) => console.error("[stripe] backfill error:", err?.message));
  } catch (err: any) {
    console.error("[stripe] init failed:", err?.message);
  }
}

(async () => {
  await registerRoutes(httpServer, app);

  // Initialize Stripe schema + managed webhook + backfill (non-blocking).
  initStripe().catch((e) => console.error("[stripe] init outer error:", e?.message));

  const set = await authStorage.setPasswordIfMissing("troy.sean.williams@gmail.com", "Bubba@666");
  if (set) console.log(`[seed] Password set for troy.sean.williams@gmail.com`);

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
