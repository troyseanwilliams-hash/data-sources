/**
 * Periodic pass that evaluates every eligible user's watchlist candidates and current
 * holdings against their signal-rule thresholds (capped to their free/Pro tier via
 * applyTierCaps), opens a new in-app + email alert the moment a rule newly triggers,
 * and auto-clears alerts whose condition is no longer true. Called from server/cron.ts
 * on a schedule — not meant to be invoked per-request (that's what the /api/signals/*
 * routes are for).
 */

import { storage } from "../storage";
import { authStorage } from "../replit_integrations/auth";
import { getStockQuote } from "./stockPrice";
import { getHistoricalBars } from "./historicalPrices";
import { computeIndicators, evaluateCandidateSignals, evaluateHoldingSignals, DEFAULT_SIGNAL_SETTINGS } from "./signalEngine";
import { sendSignalAlertEmail } from "./email";
import { SIGNALS_PRO_GATE_ENABLED, getSignalsTier, applyTierCaps } from "../admin";

function toSettingsWithDefaults(row: any) {
  if (!row) return DEFAULT_SIGNAL_SETTINGS;
  return {
    smaShortPeriod: row.smaShortPeriod ?? DEFAULT_SIGNAL_SETTINGS.smaShortPeriod,
    smaLongPeriod: row.smaLongPeriod ?? DEFAULT_SIGNAL_SETTINGS.smaLongPeriod,
    rsiPeriod: row.rsiPeriod ?? DEFAULT_SIGNAL_SETTINGS.rsiPeriod,
    rsiOverbought: row.rsiOverbought ?? DEFAULT_SIGNAL_SETTINGS.rsiOverbought,
    rsiOversold: row.rsiOversold ?? DEFAULT_SIGNAL_SETTINGS.rsiOversold,
    trimGainPct: row.trimGainPct ?? DEFAULT_SIGNAL_SETTINGS.trimGainPct,
    stopLossPct: row.stopLossPct ?? DEFAULT_SIGNAL_SETTINGS.stopLossPct,
    emailNotifications: row.emailNotifications ?? DEFAULT_SIGNAL_SETTINGS.emailNotifications,
    macdEnabled: row.macdEnabled ?? DEFAULT_SIGNAL_SETTINGS.macdEnabled,
    macdFastPeriod: row.macdFastPeriod ?? DEFAULT_SIGNAL_SETTINGS.macdFastPeriod,
    macdSlowPeriod: row.macdSlowPeriod ?? DEFAULT_SIGNAL_SETTINGS.macdSlowPeriod,
    macdSignalPeriod: row.macdSignalPeriod ?? DEFAULT_SIGNAL_SETTINGS.macdSignalPeriod,
    bollingerEnabled: row.bollingerEnabled ?? DEFAULT_SIGNAL_SETTINGS.bollingerEnabled,
    bollingerPeriod: row.bollingerPeriod ?? DEFAULT_SIGNAL_SETTINGS.bollingerPeriod,
    bollingerStdDev: row.bollingerStdDev ?? DEFAULT_SIGNAL_SETTINGS.bollingerStdDev,
    volumeConfirmationEnabled: row.volumeConfirmationEnabled ?? DEFAULT_SIGNAL_SETTINGS.volumeConfirmationEnabled,
    volumeSpikeMultiplier: row.volumeSpikeMultiplier ?? DEFAULT_SIGNAL_SETTINGS.volumeSpikeMultiplier,
    atrStopEnabled: row.atrStopEnabled ?? DEFAULT_SIGNAL_SETTINGS.atrStopEnabled,
    atrPeriod: row.atrPeriod ?? DEFAULT_SIGNAL_SETTINGS.atrPeriod,
    atrMultiplier: row.atrMultiplier ?? DEFAULT_SIGNAL_SETTINGS.atrMultiplier,
    adxFilterEnabled: row.adxFilterEnabled ?? DEFAULT_SIGNAL_SETTINGS.adxFilterEnabled,
    adxPeriod: row.adxPeriod ?? DEFAULT_SIGNAL_SETTINGS.adxPeriod,
    adxThreshold: row.adxThreshold ?? DEFAULT_SIGNAL_SETTINGS.adxThreshold,
  };
}

/**
 * Reconciles the (symbol, signalType) flags that are true RIGHT NOW for a user
 * against their currently-active alerts: creates new alert rows (+ email) for
 * anything newly true, and clears alert rows for anything no longer true.
 */
async function reconcileAlerts(userId: string, symbol: string, currentFlags: Array<{ type: string; reason: string }>, price: number, userEmail: string | null, emailEnabled: boolean) {
  const currentTypes = new Set(currentFlags.map((f) => f.type));

  // Clear alerts whose condition is no longer present.
  const existingActive = await storage.getSignalAlerts(userId, { activeOnly: true });
  for (const alert of existingActive) {
    if (alert.symbol === symbol && !currentTypes.has(alert.signalType)) {
      await storage.markSignalAlertCleared(alert.id);
    }
  }

  // Open new alerts for anything newly true.
  for (const flag of currentFlags) {
    const already = await storage.getActiveSignalAlert(userId, symbol, flag.type);
    if (already) continue;

    const created = await storage.createSignalAlert({
      userId,
      symbol,
      signalType: flag.type,
      reason: flag.reason,
      priceAtTrigger: String(price),
    });

    if (emailEnabled && userEmail) {
      const sent = await sendSignalAlertEmail({
        to: userEmail,
        symbol,
        signalType: flag.type,
        reason: flag.reason,
        price,
      });
      if (sent) await storage.markSignalAlertEmailed(created.id);
    }
  }
}

export async function runSignalMonitorPass(): Promise<{ symbolsEvaluated: number; alertsOpened: number }> {
  let symbolsEvaluated = 0;
  let alertsBefore = 0;
  let alertsAfter = 0;

  const [watchlist, allPortfolios] = await Promise.all([
    storage.getAllWatchlistItems(),
    storage.getAllPortfolios(),
  ]);

  // Eligibility mirrors requireSignalsAccess in server/admin.ts: admins always run,
  // and everyone else joins in once SIGNALS_PRO_GATE_ENABLED is flipped on (free-tier
  // users get the capped indicator set via applyTierCaps below, Pro gets the full set).
  const userIds = new Set<string>([...watchlist.map((w) => w.userId), ...allPortfolios.map((p) => p.userId)]);
  const eligibleUsers = new Map<string, { email: string | null; user: any }>();
  for (const userId of userIds) {
    const user = await authStorage.getUser(userId);
    if (!user) continue;
    const isAdmin = !!(user as any).isAdmin;
    if (isAdmin || SIGNALS_PRO_GATE_ENABLED) {
      eligibleUsers.set(userId, { email: user.email ?? null, user });
    }
  }

  for (const [userId, { email, user }] of eligibleUsers) {
    const settingsRow = await storage.getSignalSettings(userId);
    const tier = await getSignalsTier(user);
    const settings = applyTierCaps(toSettingsWithDefaults(settingsRow), tier);
    const beforeAlerts = await storage.getSignalAlerts(userId, { activeOnly: true });
    alertsBefore += beforeAlerts.length;

    // BUY-side: watchlist candidates
    const myWatchlist = watchlist.filter((w) => w.userId === userId && w.active);
    for (const item of myWatchlist) {
      const quote = await getStockQuote(item.symbol);
      const bars = await getHistoricalBars(item.symbol);
      if (!quote || !bars) continue;
      symbolsEvaluated++;
      const indicators = computeIndicators(bars, quote.price, settings);
      const targetBuyPrice = item.targetBuyPrice ? Number(item.targetBuyPrice) : null;
      const flags = evaluateCandidateSignals(indicators, settings, targetBuyPrice);
      await reconcileAlerts(userId, item.symbol, flags, quote.price, email, settings.emailNotifications);
    }

    // SELL-side: current holdings — only portfolios explicitly assigned to be monitored.
    const myPortfolios = allPortfolios.filter((p) => p.userId === userId && (p as any).monitorSignals);
    const watchlistBySymbol = new Map(watchlist.filter((w) => w.userId === userId).map((w) => [w.symbol, w]));
    for (const p of myPortfolios) {
      const holdings = await storage.getHoldings(p.id);
      for (const h of holdings) {
        const currentPrice = Number(h.currentPrice);
        if (!currentPrice) continue;
        const bars = await getHistoricalBars(h.symbol);
        if (!bars) continue;
        symbolsEvaluated++;
        const indicators = computeIndicators(bars, currentPrice, settings);
        const wl = watchlistBySymbol.get(h.symbol);
        const targetSellPrice = wl?.targetSellPrice ? Number(wl.targetSellPrice) : null;
        const flags = evaluateHoldingSignals(indicators, settings, Number(h.costBasis), targetSellPrice);
        await reconcileAlerts(userId, h.symbol, flags, currentPrice, email, settings.emailNotifications);
      }
    }

    const afterAlerts = await storage.getSignalAlerts(userId, { activeOnly: true });
    alertsAfter += afterAlerts.length;
  }

  return { symbolsEvaluated, alertsOpened: Math.max(0, alertsAfter - alertsBefore) };
}
