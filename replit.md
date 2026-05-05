# GlidePathway - Personal Finance & Retirement Planning

## Overview
GlidePathway is a personal finance and retirement planning web application. It helps users track assets, debts, subscriptions, and stock portfolios, and uses AI (OpenAI) to generate retirement glidepath analyses and portfolio insights. Features a tier-based subscription model (Free/Plus/Pro) with gated access to advanced planning tools.

## Architecture
- **Frontend**: React + Vite + TypeScript, styled with Tailwind CSS + shadcn/ui
- **Backend**: Express.js (Node.js) serving both API and frontend
- **Database**: PostgreSQL via Drizzle ORM
- **Authentication**: Custom email/password auth (bcryptjs + express-session + PostgreSQL session store)
- **AI**: OpenAI via Replit AI Integrations (AI_INTEGRATIONS_OPENAI_API_KEY)
- **Stock Data**: Finnhub API (FINNHUB_API_KEY) with Yahoo Finance fallback
- **PDF Reports**: Python/reportlab script called via child_process

## Tier System (T001)
- **Free**: 1 portfolio, 10 holdings max, basic dashboard
- **Plus ($9/mo, $7/mo annual)**: Unlimited portfolios/holdings, AI portfolio analysis, advanced planning panel, PDF report export
- **Pro ($29/mo, $22/mo annual)**: All Plus features + What-If scenarios, Monte Carlo simulation, withdrawal planner, spousal coordination, AI financial chat
- **7-Day Free Trial**: Users can start one trial of Plus or Pro (one-time, no credit card). Trial columns: trialTier, trialEndsAt, trialUsed on users table. POST /api/trial/start starts a trial. GET /api/user/tier resolves effective tier (trial overrides base if active).
- Backend: `server/tiers.ts` (tier definitions, requireTier middleware, feature flags)
- Frontend: `client/src/hooks/use-tier.ts` (useTier hook with trial support, startTrial function), `client/src/components/ui/TierGate.tsx` (gating component with trial CTA + feature bullets), `client/src/components/ui/TrialBanner.tsx` (active/expired trial banner on Dashboard)
- Tier endpoint: GET /api/user/tier (returns tier + baseTier + trial info + trialUsed), PATCH /api/user/tier (dev tier switch)
- **Effective tier resolution** (`getEffectiveTier` in server/tiers.ts): max of `user.tier` (admin override), active trial tier, and active Stripe subscription tier. Stripe tier is resolved by joining `stripe.subscriptions → subscription_items → prices → products` and reading `products.metadata->>'tier'`. The function is async (callers must `await`).

## Stripe (Payments)
- **Connector**: Replit Stripe integration (`connection:conn_stripe_*`). Uses dev sandbox in development and live in deployment (REPLIT_DEPLOYMENT switch).
- **Files**:
  - `server/stripeClient.ts` — `getUncachableStripeClient()`, `getStripeSync()` (never cache the client; tokens rotate)
  - `server/stripeRoutes.ts` — `/api/stripe/products`, `/api/stripe/subscription`, `/api/stripe/checkout`, `/api/stripe/portal`
  - `server/index.ts` — webhook route `POST /api/stripe/webhook` registered with `express.raw()` BEFORE `express.json()`. `initStripe()` runs `runMigrations` (creates `stripe.*` tables), `findOrCreateManagedWebhook`, and `syncBackfill` on boot.
  - `scripts/seed-stripe-products.ts` — idempotent seeder for Plus + Pro products with monthly + annual prices. Each product has `metadata: { tier: "plus" | "pro" }`. Run with `npx tsx scripts/seed-stripe-products.ts`.
- **Webhook**: Managed by `stripe-replit-sync` — it auto-creates the webhook in Stripe pointing at the deployed URL and syncs every event into the `stripe.*` schema. We do NOT add custom webhook handlers.
- **User columns** (added in routes.ts boot migration): `stripe_customer_id`, `stripe_subscription_id` on `users`.
- **Pricing page** (`client/src/pages/Pricing.tsx`): Upgrade buttons load `/api/stripe/products` and POST `/api/stripe/checkout` with the right priceId for monthly/annual interval, then redirect to the Stripe-hosted Checkout. The dev `PATCH /api/user/tier` switcher is still available in non-production for instant tier toggles.

## Key Files
- `shared/schema.ts` - All DB table definitions (assets, debts, subscriptions, intakeForms, portfolios, portfolioHoldings) + re-exports from models/
- `shared/models/auth.ts` - Users table (with password hash, tier column) and sessions table
- `shared/models/chat.ts` - Conversations and messages tables
- `shared/routes.ts` - API contract with typed endpoints
- `server/routes.ts` - All Express route handlers (849 lines, includes tier enforcement, PDF export, AI chat)
- `server/tiers.ts` - Tier enforcement system (requireTier, enforceFreePortfolioLimit, enforceFreeHoldingsLimit)
- `server/storage.ts` - DatabaseStorage class implementing IStorage
- `server/generate_report.py` - PDF report generator (reportlab)
- `server/services/stockPrice.ts` - Finnhub + Yahoo Finance price fetching
- `server/services/assetComposition.ts` - OpenAI sector composition with 24hr cache
- `server/cron.ts` - node-cron job updating one stock symbol per minute
- `server/replit_integrations/auth/` - Email/password auth (login, register, session management, registerUserEndpoint)

## Frontend Components (Tier-Gated Panels)
- `client/src/components/ui/AdvancedPlanningPanel.tsx` - Tax impact, healthcare trajectory, year-by-year breakdown (Plus)
- `client/src/components/ui/WhatIfPanel.tsx` - Scenario modeling with sliders (Pro)
- `client/src/components/ui/MonteCarloPanel.tsx` - 1,000 simulation Monte Carlo (Pro)
- `client/src/components/ui/WithdrawalPlannerPanel.tsx` - Tax-optimized withdrawal strategy (Pro)
- `client/src/components/ui/SpouseCoordPanel.tsx` - Dual-retirement coordination (Pro)
- `client/src/components/ui/ReportDownloadButton.tsx` - PDF download button (Plus)
- `client/src/components/ui/TierGate.tsx` - Upgrade gate wrapper + TierBadge

## Frontend Pages
- `client/src/pages/Login.tsx` - Login page with email/password form
- `client/src/pages/Register.tsx` - Registration page with email/password form
- `client/src/pages/Dashboard.tsx` - Financial overview: stat cards, glidepath chart, income breakdown, asset allocation
- `client/src/pages/Insights.tsx` - Retirement planning hub: AI analysis + all 5 tier-gated planning panels (Advanced Planning, What-If, Monte Carlo, Withdrawal Planner, Spousal Coordination) + PDF report download
- `client/src/pages/Portfolio.tsx` - Portfolio management with AI analysis (Plus)
- `client/src/App.tsx` - Frontend routing with ProtectedRoute guards
- `client/src/index.css` - Full theme (light/dark CSS vars, glass-panel, ticker animation)

## Auth Flow
Landing -> /login or /register (email + password) -> Welcome Form -> Intake Wizard (7 steps) -> Dashboard

## Sidebar Nav Order
Overview, Portfolio, Goals, Retirement, Assets, Debts, Profile, Pricing

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection string (auto-provisioned)
- `SESSION_SECRET` - Express session secret
- `FINNHUB_API_KEY` - Finnhub stock data API key
- `AI_INTEGRATIONS_OPENAI_API_KEY` - OpenAI API key (via Replit AI Integrations)
- `AI_INTEGRATIONS_OPENAI_BASE_URL` - OpenAI base URL (via Replit AI Integrations)

## Running
`npm run dev` starts Express + Vite on port 5000

## Portfolio Holdings
- Holdings support inline editing (symbol, shares, cost basis) via pencil icon per row
- PATCH /api/holdings/:id with ownership verification (IDOR-safe)
- DELETE /api/holdings/:id also has ownership checks

## Net Worth Formula
assets + primaryHomeValue + retirementSavings + portfolioValue (if includeInNetWorth) - debts
