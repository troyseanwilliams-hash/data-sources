# GlidePathway - Personal Finance & Retirement Planning

## Overview
GlidePathway is a personal finance and retirement planning web application. It helps users track assets, debts, subscriptions, and stock portfolios, and uses AI (OpenAI) to generate retirement glidepath analyses and portfolio insights.

## Architecture
- **Frontend**: React + Vite + TypeScript, styled with Tailwind CSS + shadcn/ui
- **Backend**: Express.js (Node.js) serving both API and frontend
- **Database**: PostgreSQL via Drizzle ORM
- **Authentication**: Replit Auth (OIDC via openid-client + passport)
- **AI**: OpenAI via Replit AI Integrations (AI_INTEGRATIONS_OPENAI_API_KEY)
- **Stock Data**: Finnhub API (FINNHUB_API_KEY) with Yahoo Finance fallback

## Key Files
- `shared/schema.ts` - All DB table definitions (assets, debts, subscriptions, intakeForms, portfolios, portfolioHoldings) + re-exports from models/
- `shared/models/auth.ts` - Users and sessions tables (required for Replit Auth)
- `shared/models/chat.ts` - Conversations and messages tables
- `shared/routes.ts` - API contract with typed endpoints
- `server/routes.ts` - All Express route handlers
- `server/storage.ts` - DatabaseStorage class implementing IStorage
- `server/services/stockPrice.ts` - Finnhub + Yahoo Finance price fetching
- `server/services/assetComposition.ts` - OpenAI sector composition with 24hr cache
- `server/cron.ts` - node-cron job updating one stock symbol per minute
- `server/replit_integrations/auth/` - Replit Auth setup (OIDC, sessions, passport)
- `client/src/App.tsx` - Frontend routing with ProtectedRoute guards
- `client/src/index.css` - Full theme (light/dark CSS vars, glass-panel, ticker animation)

## Auth Flow
Landing -> Login (Replit Auth OIDC) -> Welcome Form -> Intake Wizard (7 steps) -> Dashboard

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

## Net Worth Formula
assets + primaryHomeValue + retirementSavings + portfolioValue (if includeInNetWorth) - debts
