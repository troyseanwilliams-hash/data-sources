import { z } from 'zod';
import { insertAssetSchema, insertDebtSchema, insertSubscriptionSchema, insertIntakeFormSchema, insertPortfolioSchema, insertHoldingSchema, assets, debts, subscriptions, intakeForms, portfolios, portfolioHoldings } from './schema';

export const api = {
  assets: {
    list: { method: 'GET' as const, path: '/api/assets' as const, responses: { 200: z.array(z.custom<typeof assets.$inferSelect>()) } },
    create: { method: 'POST' as const, path: '/api/assets' as const, input: insertAssetSchema, responses: { 201: z.custom<typeof assets.$inferSelect>() } },
    delete: { method: 'DELETE' as const, path: '/api/assets/:id' as const, responses: { 204: z.void() } },
  },
  debts: {
    list: { method: 'GET' as const, path: '/api/debts' as const, responses: { 200: z.array(z.custom<typeof debts.$inferSelect>()) } },
    create: { method: 'POST' as const, path: '/api/debts' as const, input: insertDebtSchema, responses: { 201: z.custom<typeof debts.$inferSelect>() } },
    delete: { method: 'DELETE' as const, path: '/api/debts/:id' as const, responses: { 204: z.void() } },
  },
  subscriptions: {
    list: { method: 'GET' as const, path: '/api/subscriptions' as const, responses: { 200: z.array(z.custom<typeof subscriptions.$inferSelect>()) } },
    create: { method: 'POST' as const, path: '/api/subscriptions' as const, input: insertSubscriptionSchema, responses: { 201: z.custom<typeof subscriptions.$inferSelect>() } },
    delete: { method: 'DELETE' as const, path: '/api/subscriptions/:id' as const, responses: { 204: z.void() } },
  },
  intake: {
    get: { method: 'GET' as const, path: '/api/intake' as const, responses: { 200: z.custom<typeof intakeForms.$inferSelect>().nullable() } },
    submit: { method: 'POST' as const, path: '/api/intake' as const, input: insertIntakeFormSchema, responses: { 201: z.custom<typeof intakeForms.$inferSelect>() } },
  },
  insights: {
    generate: { method: 'POST' as const, path: '/api/insights/generate' as const, responses: { 200: z.object({ insights: z.string() }) } },
    recommendations: { method: 'GET' as const, path: '/api/insights/recommendations' as const, responses: { 200: z.object({ recommendations: z.array(z.any()), generatedAt: z.string() }) } },
  },
  portfolios: {
    list: { method: 'GET' as const, path: '/api/portfolios' as const },
    create: { method: 'POST' as const, path: '/api/portfolios' as const, input: insertPortfolioSchema },
    update: { method: 'PATCH' as const, path: '/api/portfolios/:id' as const },
    delete: { method: 'DELETE' as const, path: '/api/portfolios/:id' as const },
    holdings: { method: 'GET' as const, path: '/api/portfolios/:id/holdings' as const },
    addHolding: { method: 'POST' as const, path: '/api/portfolios/:id/holdings' as const, input: insertHoldingSchema },
    refreshPrices: { method: 'POST' as const, path: '/api/portfolios/refresh-prices' as const },
  },
  holdings: {
    update: { method: 'PATCH' as const, path: '/api/holdings/:id' as const },
    delete: { method: 'DELETE' as const, path: '/api/holdings/:id' as const },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type AssetInput = z.infer<typeof api.assets.create.input>;
export type DebtInput = z.infer<typeof api.debts.create.input>;
export type SubscriptionInput = z.infer<typeof api.subscriptions.create.input>;
export type IntakeInput = z.infer<typeof api.intake.submit.input>;
export type PortfolioInput = z.infer<typeof api.portfolios.create.input>;
export type HoldingInput = z.infer<typeof api.portfolios.addHolding.input>;
