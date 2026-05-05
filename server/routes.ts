import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { db, pool } from "./db";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, registerUserEndpoint } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
import { registerImageRoutes } from "./replit_integrations/image";
import { getStockPrice, getStockQuote, type StockQuote } from "./services/stockPrice";
import { computeAssetAllocation } from "./services/assetComposition";
import OpenAI from "openai";
import {
  requireTier,
  enforceFreePortfolioLimit,
  enforceFreeHoldingsLimit,
} from "./tiers";

import { isAuthenticated, authStorage } from "./replit_integrations/auth";

const aiClient = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);
  registerUserEndpoint(app);
  registerChatRoutes(app);
  registerImageRoutes(app);

  // ── Trial + Stripe columns migration (idempotent — runs on every boot) ───
  try {
    await pool.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS trial_tier             VARCHAR,
        ADD COLUMN IF NOT EXISTS trial_ends_at          TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS trial_used             BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS stripe_customer_id     VARCHAR,
        ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR
    `);
  } catch (e) {
    console.warn("[migration] trial/stripe columns:", (e as any).message);
  }

  // ── Stripe routes (checkout, billing portal, products, subscription) ─────
  const { registerStripeRoutes } = await import("./stripeRoutes");
  registerStripeRoutes(app);

  // ── T001: Tier info endpoint ─────────────────────────────────────────────
  // GET /api/user/tier — returns current user's tier + feature flags + trial info
  app.get("/api/user/tier", isAuthenticated, async (req: any, res) => {
    try {
      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const { getFeaturesForTier, getEffectiveTier } = await import("./tiers");

      const now = new Date();
      const effectiveTier = await getEffectiveTier(user);
      const features = getFeaturesForTier(effectiveTier);

      const trialEndsAt = (user as any).trialEndsAt ? new Date((user as any).trialEndsAt) : null;
      const trialActive = !!(user as any).trialTier && !!trialEndsAt && trialEndsAt.getTime() > now.getTime();
      const trialDaysLeft = trialActive && trialEndsAt
        ? Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
        : null;

      res.json({
        tier: effectiveTier,
        baseTier: user.tier ?? "free",
        features,
        trial: trialActive ? {
          active: true,
          tier: (user as any).trialTier,
          endsAt: trialEndsAt,
          daysLeft: trialDaysLeft,
        } : {
          active: false,
          tier: (user as any).trialTier ?? undefined,
          endsAt: trialEndsAt ?? undefined,
        },
        trialUsed: !!(user as any).trialUsed,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ── Trial: Start 7-day free trial ────────────────────────────────────────
  // POST /api/trial/start — body: { tier: "plus" | "pro" }
  app.post("/api/trial/start", isAuthenticated, async (req: any, res) => {
    try {
      const { tier } = req.body as { tier: string };
      if (!["plus", "pro"].includes(tier)) {
        return res.status(400).json({ message: "Trial tier must be 'plus' or 'pro'." });
      }

      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      if (user.tier === "plus" || user.tier === "pro") {
        return res.status(409).json({ message: "You already have an active paid plan." });
      }

      if ((user as any).trialUsed) {
        return res.status(409).json({ message: "Free trial has already been used on this account." });
      }

      const now = new Date();
      if ((user as any).trialTier && (user as any).trialEndsAt && new Date((user as any).trialEndsAt) > now) {
        return res.status(409).json({ message: "A free trial is already active on this account." });
      }

      const trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      await pool.query(
        `UPDATE users SET trial_tier = $1, trial_ends_at = $2, trial_used = TRUE, updated_at = NOW() WHERE id = $3`,
        [tier, trialEndsAt, req.user.claims.sub]
      );

      res.json({
        message: "Trial started",
        trial: { tier, endsAt: trialEndsAt, daysLeft: 7 },
      });
    } catch (e: any) {
      console.error("[trial/start]", e);
      res.status(500).json({ message: e.message });
    }
  });

  // ── T001: Admin endpoint to manually set a user's tier (dev/admin use) ──
  // PATCH /api/user/tier — body: { tier: "free" | "plus" | "pro" }
  if (process.env.NODE_ENV !== "production") {
    app.patch("/api/user/tier", isAuthenticated, async (req: any, res) => {
      try {
        const { tier } = req.body;
        if (!["free", "plus", "pro"].includes(tier)) {
          return res.status(400).json({ message: "Invalid tier. Must be free, plus, or pro." });
        }
        const updated = await authStorage.upsertUser({
          id: req.user.claims.sub,
          tier,
        });
        const { password: _, ...safeUser } = updated;
        res.json(safeUser);
      } catch (e: any) {
        res.status(400).json({ message: e.message });
      }
    });
  }

  const MARKET_INDEXES = [
    { symbol: "SPY", name: "S&P 500" },
    { symbol: "DIA", name: "Dow Jones" },
    { symbol: "QQQ", name: "Nasdaq" },
    { symbol: "IWM", name: "Russell 2000" },
    { symbol: "VT", name: "Global Markets" },
    { symbol: "TLT", name: "20+ Yr Treasury" },
  ];

  let indexCache: { data: any[]; ts: number } = { data: [], ts: 0 };

  app.get("/api/market-indexes", async (_req, res) => {
    try {
      if (Date.now() - indexCache.ts < 5 * 60 * 1000 && indexCache.data.length > 0) {
        return res.json(indexCache.data);
      }
      const results: any[] = [];
      for (const idx of MARKET_INDEXES) {
        const quote = await getStockQuote(idx.symbol);
        if (quote) {
          results.push({
            symbol: idx.symbol,
            name: idx.name,
            price: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
          });
        }
        await new Promise((r) => setTimeout(r, 250));
      }
      indexCache = { data: results, ts: Date.now() };
      res.json(results);
    } catch (e) {
      console.error("[market-indexes] Error:", e);
      res.status(500).json({ message: "Failed to fetch market indexes" });
    }
  });

  app.get(api.assets.list.path, isAuthenticated, async (req: any, res) => {
    const assets = await storage.getAssets(req.user.claims.sub);
    res.json(assets);
  });

  app.post(api.assets.create.path, isAuthenticated, async (req: any, res) => {
    try {
      const inputSchema = api.assets.create.input.extend({
        value: z.coerce.string() // numeric fields from db
      });
      const input = inputSchema.parse(req.body);
      const asset = await storage.createAsset(req.user.claims.sub, input);
      res.status(201).json(asset);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.delete(api.assets.delete.path, isAuthenticated, async (req: any, res) => {
    await storage.deleteAsset(Number(req.params.id));
    res.status(204).send();
  });

  app.get(api.debts.list.path, isAuthenticated, async (req: any, res) => {
    const debts = await storage.getDebts(req.user.claims.sub);
    res.json(debts);
  });

  app.post(api.debts.create.path, isAuthenticated, async (req: any, res) => {
    try {
      const inputSchema = api.debts.create.input.extend({
        amount: z.coerce.string(),
        interestRate: z.coerce.string(),
        minimumPayment: z.coerce.string()
      });
      const input = inputSchema.parse(req.body);
      const debt = await storage.createDebt(req.user.claims.sub, input);
      res.status(201).json(debt);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.delete(api.debts.delete.path, isAuthenticated, async (req: any, res) => {
    await storage.deleteDebt(Number(req.params.id));
    res.status(204).send();
  });

  app.get(api.subscriptions.list.path, isAuthenticated, async (req: any, res) => {
    const subs = await storage.getSubscriptions(req.user.claims.sub);
    res.json(subs);
  });

  app.post(api.subscriptions.create.path, isAuthenticated, async (req: any, res) => {
    try {
      const inputSchema = api.subscriptions.create.input.extend({
        amount: z.coerce.string()
      });
      const input = inputSchema.parse(req.body);
      const sub = await storage.createSubscription(req.user.claims.sub, input);
      res.status(201).json(sub);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.delete(api.subscriptions.delete.path, isAuthenticated, async (req: any, res) => {
    await storage.deleteSubscription(Number(req.params.id));
    res.status(204).send();
  });

  app.get(api.intake.get.path, isAuthenticated, async (req: any, res) => {
    const form = await storage.getIntakeForm(req.user.claims.sub);
    res.json(form || null);
  });

  app.post(api.intake.submit.path, isAuthenticated, async (req: any, res) => {
    try {
      const optionalIntOrNull = z.preprocess(
        (val) => {
          if (val === "" || val === null || val === undefined) return null;
          const n = Number(val);
          return isNaN(n) ? val : Math.round(n);
        },
        z.coerce.number().int().nullable().optional()
      );
      const optionalNumericOrNull = z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? null : String(val)),
        z.string().nullable().optional()
      );

      const inputSchema = api.intake.submit.input.extend({
        age: z.preprocess((v) => { const n = Number(v); return isNaN(n) ? v : Math.round(n); }, z.coerce.number().int()),
        monthlyIncome: z.coerce.string().optional().default("0"),
        currentIncome: optionalNumericOrNull,
        currentIncomeFrequency: z.string().optional(),
        spouseCurrentIncome: optionalNumericOrNull,
        spouseCurrentIncomeFrequency: z.string().optional(),
        spouseAge: optionalIntOrNull,
        targetRetirementAge: z.preprocess((v) => { const n = Number(v); return isNaN(n) ? v : Math.round(n); }, z.coerce.number().int()),
        spouseTargetRetirementAge: optionalIntOrNull,
        planningType: z.string().optional(),
        yearsUntilSocialSecurity: optionalIntOrNull,
        spouseYearsUntilSocialSecurity: optionalIntOrNull,
        socialSecurityStartAge: optionalIntOrNull,
        spouseSocialSecurityStartAge: optionalIntOrNull,
        socialSecurityAmount: optionalNumericOrNull,
        spouseSocialSecurityAmount: optionalNumericOrNull,
        primaryHomeValue: optionalNumericOrNull,
        spouseMonthlyIncome: optionalNumericOrNull,
        monthlyExpenses: optionalNumericOrNull,
        monthlyRetirementExpenses: optionalNumericOrNull,
        monthlySavingsRate: optionalNumericOrNull,
        monthlyRetirementContribution: optionalNumericOrNull,
        currentRetirementSavings: optionalNumericOrNull,
        expectedAnnualReturn: optionalNumericOrNull,
        withdrawalRate: optionalNumericOrNull,
        inflationRate: optionalNumericOrNull,
        estimatedHealthcareCost: optionalNumericOrNull,
        medicareEligibilityAge: optionalIntOrNull,
        effectiveTaxRate: optionalNumericOrNull,
        hasRothAccounts: z.boolean().optional(),
        longTermCareCost: optionalNumericOrNull,
        longTermCareStartAge: optionalIntOrNull,
        legacyGoalAmount: optionalNumericOrNull,
      });
      const input = inputSchema.parse(req.body);
      const form = await storage.upsertIntakeForm(req.user.claims.sub, input);
      res.status(201).json(form);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post(api.insights.generate.path, isAuthenticated, requireTier("plus"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [assets, debts, subs, intake] = await Promise.all([
        storage.getAssets(userId),
        storage.getDebts(userId),
        storage.getSubscriptions(userId),
        storage.getIntakeForm(userId)
      ]);

      const prompt = `
        Analyze this user's retirement profile and provide a detailed "Retirement Glidepath" overview.
        Focus on the transition to retirement at age ${intake?.targetRetirementAge || 65}.
        
        IMPORTANT: Frame all output as educational observations, NOT financial advice. Use phrases like "based on these numbers, one approach could be..." or "this profile suggests..." rather than "you should" or "I recommend". This is for informational and educational purposes only.
        
        Profile:
        - Current Age: ${intake?.age} (Spouse: ${intake?.spouseAge || 'N/A'})
        - Target Retirement Age: ${intake?.targetRetirementAge}
        - Lifestyle: ${intake?.retirementLifestyle}
        - Current Income: $${intake?.currentIncome || 0} (${intake?.currentIncomeFrequency || 'monthly'})${intake?.spouseCurrentIncome ? `, Spouse: $${intake.spouseCurrentIncome} (${intake.spouseCurrentIncomeFrequency || 'monthly'})` : ''}
        - Post-Retirement Monthly Income: $${intake?.monthlyIncome}
        - Spouse Monthly Income: $${intake?.spouseMonthlyIncome || '0'}
        - Monthly Expenses: $${intake?.monthlyExpenses || '0'}
        - Retirement Cash Buffer (total lump sum, NOT monthly): $${intake?.monthlySavingsRate || '0'} — this is a one-time liquidity reserve to bridge early retirement before Social Security starts, drawn down monthly
        - Monthly 401k/Retirement Contribution: $${intake?.monthlyRetirementContribution || '0'}/mo
        - Current Retirement Savings: $${intake?.currentRetirementSavings || '0'}
        - Expected Annual Return: ${intake?.expectedAnnualReturn || '7'}%
        - Annual Withdrawal Rate: ${intake?.withdrawalRate || '4'}% (this is the client's chosen withdrawal rate for retirement income planning — use this rate, NOT the default 4% rule)
        - Social Security: Starts at age ${intake?.socialSecurityStartAge || (intake?.age ? intake.age + (intake?.yearsUntilSocialSecurity || 10) : 'N/A')} (Amount: $${intake?.socialSecurityAmount}/mo)
        - Spouse Social Security: Starts at age ${intake?.spouseSocialSecurityStartAge || (intake?.spouseAge && intake?.spouseYearsUntilSocialSecurity != null ? intake.spouseAge + intake.spouseYearsUntilSocialSecurity : 'N/A')} (Amount: $${intake?.spouseSocialSecurityAmount || 'N/A'}/mo)
        - Home Value: $${intake?.primaryHomeValue}
        - Primary Goal: ${intake?.primaryGoal}
        - Risk Tolerance: ${intake?.riskTolerance}
        - Inflation Assumption: ${intake?.inflationRate || 3}%
        - Effective Tax Rate: ${intake?.effectiveTaxRate || 15}%${intake?.hasRothAccounts ? ' (has Roth accounts)' : ''}
        - Healthcare Cost (pre-Medicare): $${intake?.estimatedHealthcareCost || 0}/mo, Medicare at age ${intake?.medicareEligibilityAge || 65}
        - Long-Term Care: $${intake?.longTermCareCost || 0}/mo from age ${intake?.longTermCareStartAge || 80}
        - Legacy Goal: $${intake?.legacyGoalAmount || 0}
        
        Financial Data:
        - Assets: ${assets.map(a => `${a.name}: $${a.value}`).join(', ')}
        - Debts: ${debts.map(d => `${d.name}: $${d.amount}`).join(', ')}
        - Subscriptions: ${subs.map(s => `${s.name}: $${s.amount}`).join(', ')}

        Factor in the monthly savings rate as ongoing contributions and the expected annual return for growth projections.
        Consider whether retirement income (${intake?.withdrawalRate || '4'}% annual withdrawal + Social Security) covers the monthly expenses.
        Provide a 3-5 step plan with a specific income breakdown using the client's ${intake?.withdrawalRate || '4'}% withdrawal rate from total assets. Do NOT default to 4% if the client has set a different rate.
      `;

      const aiResponse = await aiClient.chat.completions.create({
        model: "gpt-5.1",
        messages: [{ role: "user", content: prompt }],
      });

      res.json({ insights: aiResponse.choices[0]?.message?.content || "Could not generate insights." });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Failed to generate insights" });
    }
  });

  app.post("/api/goals/guidance", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [assets, debts, subs, intake, portfolios] = await Promise.all([
        storage.getAssets(userId),
        storage.getDebts(userId),
        storage.getSubscriptions(userId),
        storage.getIntakeForm(userId),
        storage.getPortfolios(userId)
      ]);

      let portfolioValue = 0;
      const portfolioBreakdown: Record<string, number> = { "pre-tax": 0, "roth": 0, "taxable": 0 };
      const nwPortfolios = portfolios.filter(p => p.includeInNetWorth);
      for (const p of nwPortfolios) {
        const holdings = await storage.getHoldings(p.id);
        const pVal = holdings.reduce((sum, h) => sum + Number(h.shares) * Number(h.currentPrice), 0);
        portfolioValue += pVal;
        portfolioBreakdown[p.taxType || "pre-tax"] = (portfolioBreakdown[p.taxType || "pre-tax"] || 0) + pVal;
      }

      const totalAssets = assets.reduce((sum, a) => sum + Number(a.value || 0), 0);
      const totalDebts = debts.reduce((sum, d) => sum + Number(d.amount || 0), 0);
      const netWorth = totalAssets + Number(intake?.primaryHomeValue || 0) + Number(intake?.currentRetirementSavings || 0) + portfolioValue - totalDebts;
      const monthlyExpenses = Number(intake?.monthlyExpenses || 0);
      const withdrawalRate = Number(intake?.withdrawalRate || 4) / 100;
      const monthlyWithdrawal = netWorth * withdrawalRate / 12;
      const totalMonthlyIncome = Number(intake?.monthlyIncome || 0) + Number(intake?.spouseMonthlyIncome || 0) + monthlyWithdrawal;
      const readinessScore = monthlyExpenses > 0 ? Math.min(100, Math.round((totalMonthlyIncome / monthlyExpenses) * 100)) : 50;

      const prompt = `You are a retirement planning analysis tool. Based on the following client profile, provide exactly 4 specific observations about this retirement glidepath. Frame each as an educational observation (e.g., "This profile suggests...", "Based on these numbers...", "One consideration is...") rather than direct financial advice. These are for informational purposes only and should not be taken as personalized financial advice.

Client Profile:
- Age: ${intake?.age || 'Unknown'}, Spouse Age: ${intake?.spouseAge || 'N/A'}
- Target Retirement Age: ${intake?.targetRetirementAge || 65}
- Primary Goal: ${intake?.primaryGoal || 'Not set'}
- Risk Tolerance: ${intake?.riskTolerance || 'Medium'}
- Retirement Lifestyle: ${intake?.retirementLifestyle || 'comfortable'}
- Current Income: $${intake?.currentIncome || 0} (${intake?.currentIncomeFrequency || 'monthly'})${intake?.spouseCurrentIncome && Number(intake.spouseCurrentIncome) > 0 ? `, Spouse: $${intake.spouseCurrentIncome} (${intake.spouseCurrentIncomeFrequency || 'monthly'})` : ''}
- Post-Retirement Monthly Income: $${intake?.monthlyIncome || 0}
- Spouse Monthly Income: $${intake?.spouseMonthlyIncome || 0}
- Monthly Expenses: $${monthlyExpenses}
- Retirement Cash Buffer (total lump sum, NOT monthly): $${intake?.monthlySavingsRate || 0} — one-time liquidity reserve drawn down monthly to bridge early retirement before Social Security starts
- Monthly 401k/Retirement Contribution: $${intake?.monthlyRetirementContribution || 0}/mo
- Current Retirement Savings: $${intake?.currentRetirementSavings || 0}
- Expected Annual Return: ${intake?.expectedAnnualReturn || 7}%
- Withdrawal Rate: ${(withdrawalRate * 100).toFixed(1)}%
- Net Worth (estimated): $${netWorth.toLocaleString()}
- Portfolio Breakdown: Pre-Tax $${Math.round(portfolioBreakdown["pre-tax"]).toLocaleString()}, Roth $${Math.round(portfolioBreakdown["roth"]).toLocaleString()}, Taxable $${Math.round(portfolioBreakdown["taxable"]).toLocaleString()}
- Retirement Readiness Score: ${readinessScore}%
- Social Security: Starts at age ${intake?.socialSecurityStartAge || (intake?.age ? intake.age + (intake?.yearsUntilSocialSecurity || 10) : 'N/A')} ($${intake?.socialSecurityAmount || 0}/mo)
- Spouse SS: Starts at age ${intake?.spouseSocialSecurityStartAge || (intake?.spouseAge && intake?.spouseYearsUntilSocialSecurity != null ? intake.spouseAge + intake.spouseYearsUntilSocialSecurity : 'N/A')} ($${intake?.spouseSocialSecurityAmount || 0}/mo)
- Assumed Inflation Rate: ${intake?.inflationRate || 3}%
- Effective Tax Rate on Withdrawals: ${intake?.effectiveTaxRate || 15}%${intake?.hasRothAccounts ? ' (has Roth accounts)' : ''}
- Pre-Medicare Healthcare Cost: $${intake?.estimatedHealthcareCost || 0}/mo (Medicare at ${intake?.medicareEligibilityAge || 65})
- Long-Term Care Estimate: $${intake?.longTermCareCost || 0}/mo from age ${intake?.longTermCareStartAge || 80}
- Legacy/Estate Goal: $${intake?.legacyGoalAmount || 0}
- Assets: ${assets.map(a => `${a.name}: $${a.value}`).join(', ') || 'None listed'}
- Debts: ${debts.map(d => `${d.name}: $${d.amount} at ${d.interestRate}%`).join(', ') || 'None listed'}
- Subscriptions: ${subs.map(s => `${s.name}: $${s.amount}/${s.billingCycle}`).join(', ') || 'None listed'}

Respond ONLY with a JSON array of exactly 4 strings. Each string should be a specific observation (2-3 sentences) framed as educational insight, NOT financial advice. Use language like "Based on this profile...", "One area worth exploring...", "This data suggests..." rather than "You should" or "I recommend". Focus on their primary goal of "${intake?.primaryGoal || 'retirement'}". Consider inflation impact, tax efficiency, healthcare gap coverage, long-term care planning, and estate goals. Do not include any other text, markdown, or formatting outside the JSON array.`;

      const aiResponse = await aiClient.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
      });

      const content = aiResponse.choices[0]?.message?.content || "[]";
      let recommendations: string[];
      try {
        recommendations = JSON.parse(content);
        if (!Array.isArray(recommendations)) throw new Error("Not an array");
      } catch {
        recommendations = content.split('\n').filter((line: string) => line.trim().length > 10).slice(0, 4);
      }

      res.json({ recommendations });
    } catch (error) {
      console.error("[goals/guidance]", error);
      res.status(500).json({ message: "Failed to generate guidance" });
    }
  });

  // --- Portfolio Routes ---
  async function verifyPortfolioOwnership(userId: string, portfolioId: number) {
    const portfolio = await storage.getPortfolioById(portfolioId);
    if (!portfolio || portfolio.userId !== userId) return null;
    return portfolio;
  }

  app.get(api.portfolios.list.path, isAuthenticated, async (req: any, res) => {
    const result = await storage.getPortfolios(req.user.claims.sub);
    res.json(result);
  });

  app.get("/api/portfolios/all-holdings", isAuthenticated, async (req: any, res) => {
    const holdings = await storage.getAllUserHoldings(req.user.claims.sub);
    res.json(holdings);
  });

  app.get("/api/portfolios/ticker-quotes", isAuthenticated, async (req: any, res) => {
    try {
      const holdings = await storage.getAllUserHoldings(req.user.claims.sub);
      const symbols = [...new Set(holdings.map(h => h.symbol.toUpperCase()))];
      const quotes: StockQuote[] = [];
      for (const symbol of symbols) {
        const quote = await getStockQuote(symbol);
        if (quote) quotes.push(quote);
      }
      res.json(quotes);
    } catch (e: any) {
      console.error("[ticker-quotes] Error:", e);
      res.status(500).json({ message: "Failed to fetch ticker quotes" });
    }
  });

  app.get("/api/portfolios/asset-allocation", isAuthenticated, async (req: any, res) => {
    try {
      const holdings = await storage.getAllUserHoldings(req.user.claims.sub);
      const allocation = await computeAssetAllocation(holdings);
      res.json(allocation);
    } catch (e: any) {
      console.error("[asset-allocation] Error:", e);
      res.status(500).json({ message: "Failed to compute asset allocation" });
    }
  });

  app.post(api.portfolios.create.path, isAuthenticated, enforceFreePortfolioLimit, async (req: any, res) => {
    try {
      const input = api.portfolios.create.input.parse(req.body);
      const portfolio = await storage.createPortfolio(req.user.claims.sub, input);
      res.status(201).json(portfolio);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.patch(api.portfolios.update.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const id = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(userId, id);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      const data: any = {};
      if (req.body.name !== undefined) data.name = req.body.name;
      if (req.body.includeInNetWorth !== undefined) data.includeInNetWorth = req.body.includeInNetWorth;
      if (req.body.taxType !== undefined) data.taxType = req.body.taxType;
      const updated = await storage.updatePortfolio(id, data);
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.delete(api.portfolios.delete.path, isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const id = Number(req.params.id);
    const portfolio = await verifyPortfolioOwnership(userId, id);
    if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
    await storage.deletePortfolio(id);
    res.status(204).send();
  });

  app.get(api.portfolios.holdings.path, isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const id = Number(req.params.id);
    const portfolio = await verifyPortfolioOwnership(userId, id);
    if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
    const holdings = await storage.getHoldings(id);
    res.json(holdings);
  });

  app.post(api.portfolios.addHolding.path, isAuthenticated, enforceFreeHoldingsLimit, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const portfolioId = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(userId, portfolioId);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      const inputSchema = api.portfolios.addHolding.input.omit({ portfolioId: true }).extend({
        shares: z.coerce.string(),
        costBasis: z.coerce.string(),
      });
      const input = inputSchema.parse(req.body);
      const symbol = input.symbol.toUpperCase();
      const price = await getStockPrice(symbol);
      const holding = await storage.addHolding({
        ...input,
        symbol,
        portfolioId,
        currentPrice: price ? price.toFixed(2) : "0",
      });
      res.status(201).json(holding);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.patch(api.holdings.update.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const userId = req.user.claims.sub;
      const holding = await storage.getHoldingById(id);
      if (!holding) return res.status(404).json({ message: "Holding not found" });
      const portfolio = await storage.getPortfolioById(holding.portfolioId);
      if (!portfolio || portfolio.userId !== userId) return res.status(403).json({ message: "Forbidden" });
      const { shares, costBasis, symbol } = req.body;
      if (shares !== undefined && (isNaN(Number(shares)) || Number(shares) <= 0)) return res.status(400).json({ message: "Shares must be a positive number" });
      if (costBasis !== undefined && (isNaN(Number(costBasis)) || Number(costBasis) < 0)) return res.status(400).json({ message: "Cost basis must be a non-negative number" });
      if (symbol !== undefined && typeof symbol === "string" && symbol.trim().length === 0) return res.status(400).json({ message: "Symbol cannot be empty" });
      const updated = await storage.updateHolding(id, { shares, costBasis, symbol });
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.delete(api.holdings.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const userId = req.user.claims.sub;
      const holding = await storage.getHoldingById(id);
      if (!holding) return res.status(404).json({ message: "Holding not found" });
      const portfolio = await storage.getPortfolioById(holding.portfolioId);
      if (!portfolio || portfolio.userId !== userId) return res.status(403).json({ message: "Forbidden" });
      await storage.deleteHolding(id);
      res.status(204).send();
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post(api.portfolios.refreshPrices.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userPortfolios = await storage.getPortfolios(userId);
      let updated = 0;
      for (const p of userPortfolios) {
        const holdings = await storage.getHoldings(p.id);
        for (const h of holdings) {
          const price = await getStockPrice(h.symbol);
          if (price !== null) {
            await storage.updateHoldingPrice(h.id, price.toFixed(2));
            updated++;
          }
        }
      }
      res.json({ updated });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/portfolios/:id/analyze", isAuthenticated, requireTier("plus"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const portfolioId = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(userId, portfolioId);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });

      const holdings = await storage.getHoldings(portfolioId);
      if (holdings.length === 0) {
        return res.status(400).json({ message: "Portfolio has no holdings to analyze" });
      }

      const composition = await computeAssetAllocation(holdings);
      const intake = await storage.getIntakeForm(userId);

      const holdingsSummary = holdings.map((h: any) => {
        const value = Number(h.shares) * Number(h.currentPrice);
        const cost = Number(h.shares) * Number(h.costBasis);
        const gain = value - cost;
        const gainPct = cost > 0 ? ((gain / cost) * 100).toFixed(1) : "0";
        return `${h.symbol}: ${Number(h.shares).toFixed(2)} shares @ $${Number(h.currentPrice).toFixed(2)} (cost $${Number(h.costBasis).toFixed(2)}, gain ${gain >= 0 ? '+' : ''}${gainPct}%)`;
      }).join('\n');

      const totalValue = holdings.reduce((sum: number, h: any) => sum + Number(h.shares) * Number(h.currentPrice), 0);
      const sectorSummary = composition.map((s: any) => `${s.name}: $${s.value.toLocaleString()} (${((s.value / totalValue) * 100).toFixed(1)}%)`).join('\n');

      const currentAge = Number(intake?.age || 30);
      const retirementAge = Number(intake?.targetRetirementAge || 65);
      const yearsToRetirement = Math.max(0, retirementAge - currentAge);

      let targetStocks: number, targetBonds: number, phase: string, phaseGuidance: string;
      if (yearsToRetirement <= 0) {
        targetStocks = 40; targetBonds = 60; phase = "In Retirement";
        phaseGuidance = "This investor is already retired. Capital preservation and income generation are the top priorities. A conservative 40/60 stock-to-bond allocation helps protect against sequence-of-returns risk while maintaining some growth to outpace inflation.";
      } else if (yearsToRetirement <= 2) {
        targetStocks = 50; targetBonds = 50; phase = "Near Retirement (0-2 years)";
        phaseGuidance = "This investor is within 2 years of retirement. Shift toward a balanced 50/50 allocation to reduce volatility and protect accumulated savings. Begin building a cash reserve for the first 1-2 years of withdrawals.";
      } else if (yearsToRetirement <= 5) {
        targetStocks = 60; targetBonds = 40; phase = "Approaching Retirement (3-5 years)";
        phaseGuidance = "This investor is 3-5 years from retirement. A 60/40 allocation begins the transition toward capital preservation while maintaining enough growth potential to reach the target nest egg. Gradually reduce equity exposure each year.";
      } else if (yearsToRetirement <= 10) {
        targetStocks = 70; targetBonds = 30; phase = "Mid-Career (6-10 years)";
        phaseGuidance = "This investor has 6-10 years until retirement. A 70/30 allocation balances growth with increasing stability. Start thinking about reducing concentrated positions and moving toward broad index funds.";
      } else if (yearsToRetirement <= 20) {
        targetStocks = 80; targetBonds = 20; phase = "Growth Phase (11-20 years)";
        phaseGuidance = "This investor has 11-20 years until retirement. An 80/20 growth-oriented allocation is appropriate — maximize returns through low-cost index funds while bonds provide a stability buffer during market downturns.";
      } else {
        targetStocks = 90; targetBonds = 10; phase = "Early Career (20+ years)";
        phaseGuidance = "This investor has 20+ years until retirement. An aggressive 90/10 allocation maximizes long-term compounding. Time is on their side to ride out market volatility. Focus on low-cost total market index funds.";
      }
      const allocationLabel = `${targetStocks}/${targetBonds}`;

      const prompt = `You are a portfolio analysis tool that evaluates holdings based on current market conditions, portfolio blend strength, and retirement timeline. Focus on low-cost index fund strategies. Frame all output as educational observations for informational purposes only — NOT as personalized financial advice. Use language like "This portfolio appears to...", "Based on this allocation...", "One consideration might be..." rather than "You should" or "I recommend".

PORTFOLIO HOLDINGS:
${holdingsSummary}

Total Portfolio Value: $${totalValue.toLocaleString()}

SECTOR ALLOCATION:
${sectorSummary}

INVESTOR PROFILE:
- Age: ${currentAge}
- Target Retirement Age: ${retirementAge}
- Years to Retirement: ${yearsToRetirement}
- Retirement Phase: ${phase}
- Risk Tolerance: ${intake?.riskTolerance || 'Medium'}
- Primary Goal: ${intake?.primaryGoal || 'Not set'}
- Monthly Expenses: $${intake?.monthlyExpenses || 0}
- Withdrawal Rate: ${intake?.withdrawalRate || 4}%
- Assumed Inflation Rate: ${intake?.inflationRate || 3}%
- Effective Tax Rate on Withdrawals: ${intake?.effectiveTaxRate || 15}%${intake?.hasRothAccounts ? ' (has Roth accounts — partially tax-free)' : ''}
- Pre-Medicare Healthcare Cost: $${intake?.estimatedHealthcareCost || 0}/mo (Medicare at age ${intake?.medicareEligibilityAge || 65})
- Long-Term Care Est.: $${intake?.longTermCareCost || 0}/mo starting age ${intake?.longTermCareStartAge || 80}
- Legacy/Estate Goal: $${intake?.legacyGoalAmount || 0}
- Portfolio Tax Type: ${portfolio.taxType || 'not specified'}

TARGET ALLOCATION STRATEGY (based on retirement timeline):
Target: ${targetStocks}% stocks / ${targetBonds}% bonds — ${phase}
${phaseGuidance}

The allocation should get progressively more conservative as retirement approaches:
- 20+ years out: ~90/10 (aggressive growth)
- 11-20 years out: ~80/20 (growth)
- 6-10 years out: ~70/30 (moderate growth)
- 3-5 years out: ~60/40 (balanced, transitioning)
- 0-2 years out: ~50/50 (capital preservation)
- In retirement: ~40/60 (income-focused, conservative)

Respond with ONLY a valid JSON object (no markdown, no explanation) with this exact structure:
{
  "riskScore": <number 1-100, where 1=very conservative/safe, 100=very aggressive/risky>,
  "grade": "<letter grade A+ through F based on how well this portfolio aligns with the ${allocationLabel} target for someone ${yearsToRetirement} years from retirement>",
  "gradeReason": "<one sentence explaining the grade, referencing the retirement timeline>",
  "targetComparison": "<2-3 sentences observing how this portfolio compares to the target ${allocationLabel} allocation for the ${phase} phase. Note how close or far the current stock/bond split is from the target. If too aggressive or too conservative for this timeline, note that.>",
  "marketConditionNote": "<2-3 sentences observing how this portfolio appears positioned given current market conditions and the ${phase} timeline. Note sector concentration, downside protection adequacy, and whether the risk level matches someone ${yearsToRetirement} years from retirement.>",
  "recommendations": [
    "<observation 1 — specific to the ${phase} timeline, framed as educational insight>",
    "<observation 2 — specific to the ${phase} timeline, framed as educational insight>",
    "<observation 3 — specific to the ${phase} timeline, framed as educational insight>",
    "<observation 4 — specific to the ${phase} timeline, framed as educational insight>"
  ]
}

IMPORTANT GUIDELINES:
- Frame ALL output as educational observations, NOT financial advice.
- The retirement timeline is the PRIMARY factor — a portfolio that's appropriate for someone 20 years out is too risky for someone 3 years out, and vice versa.
- Grade harshly if the portfolio's risk level doesn't match the retirement timeline (e.g., 90% stocks when 2 years from retirement = poor grade).
- Grade favorably if the allocation closely matches the target ${allocationLabel} blend for the ${phase} phase.
- Note diversification patterns and low-cost index fund alternatives (VTI, VXUS, BND, SCHD) where relevant.
- Consider sector concentration risk — heavy weighting in any single sector is worth noting, especially as retirement nears.
- Be specific — reference actual ticker symbols and percentages.
- The client's chosen withdrawal rate is ${intake?.withdrawalRate || 4}% — use this as the baseline for retirement income planning, not the standard 4% rule.`;

      const response = await aiClient.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_completion_tokens: 1000,
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content?.trim() || "{}";
      const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

      let analysis;
      try {
        analysis = JSON.parse(cleaned);
      } catch {
        return res.status(500).json({ message: "Failed to parse AI analysis" });
      }

      res.json({
        ...analysis,
        composition,
        totalValue,
        analysisDate: new Date().toISOString(),
      });
    } catch (error) {
      console.error("[portfolio/analyze]", error);
      res.status(500).json({ message: "Failed to analyze portfolio" });
    }
  });

  app.post("/api/welcome", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const schema = z.object({
        salutation: z.string().optional().default(""),
        firstName: z.string().optional().default(""),
        lastName: z.string().optional().default(""),
        email: z.string().optional().default(""),
        mobilePhone: z.string().optional().default(""),
        smsOptIn: z.boolean().optional().default(false),
        emailOptIn: z.boolean().optional().default(false),
      });
      const input = schema.parse(req.body);
      const user = await authStorage.upsertUser({
        id: userId,
        salutation: input.salutation || null,
        firstName: input.firstName || null,
        lastName: input.lastName || null,
        email: input.email || null,
        mobilePhone: input.mobilePhone || null,
        smsOptIn: input.smsOptIn,
        emailOptIn: input.emailOptIn,
        welcomeCompleted: true,
      });
      const { password: _, ...safeUser } = user;
      res.json(safeUser);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ── T009: PDF Report Export (Plus+) ──────────────────────────────────────
  // GET /api/report/pdf — generates a full retirement report PDF via Python/reportlab
  app.get("/api/report/pdf", isAuthenticated, requireTier("plus"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [assetsData, debtsData, subsData, intakeData, portfoliosList, userData] = await Promise.all([
        storage.getAssets(userId),
        storage.getDebts(userId),
        storage.getSubscriptions(userId),
        storage.getIntakeForm(userId),
        storage.getPortfolios(userId),
        authStorage.getUser(userId),
      ]);

      const portfoliosWithHoldings = await Promise.all(
        portfoliosList.map(async (p) => {
          const holdings = await storage.getHoldings(p.id);
          return { ...p, holdings };
        })
      );

      const payload = JSON.stringify({
        intake: intakeData,
        assets: assetsData,
        debts: debtsData,
        subscriptions: subsData,
        portfolios: portfoliosWithHoldings,
        user: userData ? { firstName: (userData as any).firstName, lastName: (userData as any).lastName } : {},
      });

      const { spawn } = await import("child_process");
      const pathMod = await import("path");
      const scriptPath = pathMod.join(process.cwd(), "server", "generate_report.py");

      const py = spawn("python3", [scriptPath], { stdio: ["pipe", "pipe", "pipe"] });
      const chunks: Buffer[] = [];
      const errChunks: Buffer[] = [];

      py.stdout.on("data", (d: Buffer) => chunks.push(d));
      py.stderr.on("data", (d: Buffer) => errChunks.push(d));
      py.stdin.write(payload);
      py.stdin.end();

      await new Promise<void>((resolve, reject) => {
        py.on("close", (code: number) => {
          if (code === 0) resolve();
          else reject(new Error(errChunks.map((b: Buffer) => b.toString()).join("")));
        });
      });

      const pdfBuffer = Buffer.concat(chunks);
      const firstName = (userData as any)?.firstName || "Member";
      const fn = `GlidePathway-Report-${firstName}-${new Date().toISOString().slice(0, 10)}.pdf`;
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${fn}"`);
      res.setHeader("Content-Length", pdfBuffer.length);
      res.send(pdfBuffer);
    } catch (error: any) {
      console.error("[report/pdf]", error);
      res.status(500).json({ message: "Failed to generate PDF report", detail: error.message });
    }
  });

  // ── T008: AI Financial Chat (Pro) ────────────────────────────────────────
  // POST /api/chat/financial — streaming SSE with full financial context injected server-side
  app.post("/api/chat/financial", isAuthenticated, requireTier("pro"), async (req: any, res) => {
    try {
      const { messages = [], systemPrompt } = req.body as {
        messages: Array<{ role: "user" | "assistant"; content: string }>;
        systemPrompt?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ message: "messages array is required" });
      }

      // SSE headers
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      const systemContent = systemPrompt?.trim() || [
        "You are a retirement planning AI advisor for GlidePathway.",
        "Provide specific, personalized, educational guidance based on the user's financial profile.",
        "Frame advice as observations and considerations, not directives — this is for informational purposes only.",
        "Use markdown formatting with ## headers, bullet lists, and **bold** key numbers.",
        "End every response with a brief educational caveat.",
      ].join(" ");

      const stream = await aiClient.chat.completions.create({
        model: "gpt-5.1",
        messages: [
          { role: "system", content: systemContent },
          ...messages.map(m => ({ role: m.role as "user" | "assistant", content: m.content })),
        ],
        stream: true,
        max_completion_tokens: 2048,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content ?? "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      res.write("data: [DONE]\n\n");
      res.end();
    } catch (error: any) {
      console.error("[chat/financial]", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Stream error" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ message: "Failed to stream response" });
      }
    }
  });

  return httpServer;
}
