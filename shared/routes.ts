import { z } from 'zod';
import { insertAssetSchema, insertDebtSchema, insertSubscriptionSchema, insertIntakeFormSchema, insertPortfolioSchema, insertHoldingSchema, insertWatchlistItemSchema, updateSignalSettingsSchema, assets, debts, subscriptions, intakeForms, portfolios, portfolioHoldings, watchlistItems, signalSettings, signalAlerts } from './schema';

export const api = {
  assets: {
    list: { method: 'GET' as const, path: '/api/assets' as const, responses: { 200: z.array(z.custom<typeof assets.$inferSelect>()) } },
    create: { method: 'POST' as const, path: '/api/assets' as const, input: insertAssetSchema, responses: { 201: z.custom<typeof assets.$inferSelect>() } },
    update: { method: 'PATCH' as const, path: '/api/assets/:id' as const, input: insertAssetSchema.partial() },
    delete: { method: 'DELETE' as const, path: '/api/assets/:id' as const, responses: { 204: z.void() } },
  },
  debts: {
    list: { method: 'GET' as const, path: '/api/debts' as const, responses: { 200: z.array(z.custom<typeof debts.$inferSelect>()) } },
    create: { method: 'POST' as const, path: '/api/debts' as const, input: insertDebtSchema, responses: { 201: z.custom<typeof debts.$inferSelect>() } },
    update: { method: 'PATCH' as const, path: '/api/debts/:id' as const, input: insertDebtSchema.partial() },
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
    updateCash: { method: 'PATCH' as const, path: '/api/portfolios/:id/cash' as const },
    updateMonitoring: { method: 'PATCH' as const, path: '/api/portfolios/:id/monitor' as const },
  },
  holdings: {
    update: { method: 'PATCH' as const, path: '/api/holdings/:id' as const },
    delete: { method: 'DELETE' as const, path: '/api/holdings/:id' as const },
  },
  watchlist: {
    list: { method: 'GET' as const, path: '/api/watchlist' as const, responses: { 200: z.array(z.custom<typeof watchlistItems.$inferSelect>()) } },
    create: { method: 'POST' as const, path: '/api/watchlist' as const, input: insertWatchlistItemSchema, responses: { 201: z.custom<typeof watchlistItems.$inferSelect>() } },
    update: { method: 'PATCH' as const, path: '/api/watchlist/:id' as const },
    delete: { method: 'DELETE' as const, path: '/api/watchlist/:id' as const, responses: { 204: z.void() } },
  },
  signals: {
    settings: { method: 'GET' as const, path: '/api/signals/settings' as const },
    updateSettings: { method: 'PATCH' as const, path: '/api/signals/settings' as const, input: updateSignalSettingsSchema },
    recommendations: { method: 'GET' as const, path: '/api/signals/recommendations' as const },
    holdingSignals: { method: 'GET' as const, path: '/api/signals/holdings' as const },
    alerts: { method: 'GET' as const, path: '/api/signals/alerts' as const, responses: { 200: z.array(z.custom<typeof signalAlerts.$inferSelect>()) } },
    markAlertRead: { method: 'PATCH' as const, path: '/api/signals/alerts/:id/read' as const },
    markAllAlertsRead: { method: 'POST' as const, path: '/api/signals/alerts/read-all' as const },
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
export type AssetUpdateInput = z.infer<typeof api.assets.update.input>;
export type DebtInput = z.infer<typeof api.debts.create.input>;
export type DebtUpdateInput = z.infer<typeof api.debts.update.input>;
export type SubscriptionInput = z.infer<typeof api.subscriptions.create.input>;
export type IntakeInput = z.infer<typeof api.intake.submit.input>;
export type PortfolioInput = z.infer<typeof api.portfolios.create.input>;
export type HoldingInput = z.infer<typeof api.portfolios.addHolding.input>;
export type WatchlistItemInput = z.infer<typeof api.watchlist.create.input>;
export type SignalSettingsInput = z.infer<typeof api.signals.updateSettings.input>;
