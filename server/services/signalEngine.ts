/**
 * Rule-based BUY/SELL signal engine.
 *
 * IMPORTANT: everything here is a transparent, editable technical-indicator rule —
 * not investment advice. Signals are informational flags based on price history
 * (moving-average crossovers, RSI, and simple % thresholds off cost basis / a
 * user-set target price). No AI judgment, no black box. Users are responsible for
 * their own investment decisions; this never places trades.
 */

import { sma, rsi, goldenCross, deathCross, pctChange } from "./technicalIndicators";
import type { SignalSettings } from "@shared/schema";

export interface Indicators {
  price: number;
  smaShort: number | null;
  smaLong: number | null;
  rsiValue: number | null;
  goldenCrossNow: boolean;
  deathCrossNow: boolean;
}

export interface SignalFlag {
  type: "buy" | "sell" | "trim" | "stop_loss" | "target_buy" | "target_sell";
  reason: string;
}

export const DEFAULT_SIGNAL_SETTINGS: Pick<
  SignalSettings,
  "smaShortPeriod" | "smaLongPeriod" | "rsiPeriod" | "rsiOverbought" | "rsiOversold" | "trimGainPct" | "stopLossPct" | "emailNotifications"
> = {
  smaShortPeriod: 50,
  smaLongPeriod: 200,
  rsiPeriod: 14,
  rsiOverbought: "70" as any,
  rsiOversold: "30" as any,
  trimGainPct: "25" as any,
  stopLossPct: "15" as any,
  emailNotifications: true,
};

export function computeIndicators(closes: number[], currentPrice: number, settings: typeof DEFAULT_SIGNAL_SETTINGS): Indicators {
  return {
    price: currentPrice,
    smaShort: sma(closes, settings.smaShortPeriod),
    smaLong: sma(closes, settings.smaLongPeriod),
    rsiValue: rsi(closes, settings.rsiPeriod),
    goldenCrossNow: goldenCross(closes, settings.smaShortPeriod, settings.smaLongPeriod),
    deathCrossNow: deathCross(closes, settings.smaShortPeriod, settings.smaLongPeriod),
  };
}

/** BUY-side signals for a watchlist candidate (or any symbol you don't yet own). */
export function evaluateCandidateSignals(
  ind: Indicators,
  settings: typeof DEFAULT_SIGNAL_SETTINGS,
  targetBuyPrice?: number | null
): SignalFlag[] {
  const flags: SignalFlag[] = [];
  const rsiOversold = Number(settings.rsiOversold);

  if (ind.goldenCrossNow) {
    flags.push({
      type: "buy",
      reason: `Golden cross: ${settings.smaShortPeriod}-day SMA ($${ind.smaShort?.toFixed(2)}) just crossed above the ${settings.smaLongPeriod}-day SMA ($${ind.smaLong?.toFixed(2)}) — a classic bullish trend-change signal.`,
    });
  }
  if (ind.rsiValue !== null && ind.rsiValue <= rsiOversold) {
    flags.push({
      type: "buy",
      reason: `RSI(${settings.rsiPeriod}) is ${ind.rsiValue.toFixed(1)}, at or below your oversold threshold of ${rsiOversold} — historically a point where a bounce is more likely.`,
    });
  }
  if (targetBuyPrice && ind.price <= targetBuyPrice) {
    flags.push({
      type: "target_buy",
      reason: `Price $${ind.price.toFixed(2)} has reached your target buy price of $${targetBuyPrice.toFixed(2)}.`,
    });
  }
  return flags;
}

/** SELL/trim signals for a symbol you already hold. */
export function evaluateHoldingSignals(
  ind: Indicators,
  settings: typeof DEFAULT_SIGNAL_SETTINGS,
  costBasis: number,
  targetSellPrice?: number | null
): SignalFlag[] {
  const flags: SignalFlag[] = [];
  const rsiOverbought = Number(settings.rsiOverbought);
  const trimGainPct = Number(settings.trimGainPct);
  const stopLossPct = Number(settings.stopLossPct);
  const gainPct = pctChange(ind.price, costBasis);

  if (ind.deathCrossNow) {
    flags.push({
      type: "sell",
      reason: `Death cross: ${settings.smaShortPeriod}-day SMA ($${ind.smaShort?.toFixed(2)}) just crossed below the ${settings.smaLongPeriod}-day SMA ($${ind.smaLong?.toFixed(2)}) — a classic bearish trend-change signal.`,
    });
  }
  if (ind.rsiValue !== null && ind.rsiValue >= rsiOverbought) {
    flags.push({
      type: "sell",
      reason: `RSI(${settings.rsiPeriod}) is ${ind.rsiValue.toFixed(1)}, at or above your overbought threshold of ${rsiOverbought} — historically a point where a pullback is more likely.`,
    });
  }
  if (gainPct >= trimGainPct) {
    flags.push({
      type: "trim",
      reason: `Up ${gainPct.toFixed(1)}% from your $${costBasis.toFixed(2)} cost basis, past your ${trimGainPct}% take-profit threshold — consider trimming to lock in gains.`,
    });
  }
  if (gainPct <= -stopLossPct) {
    flags.push({
      type: "stop_loss",
      reason: `Down ${Math.abs(gainPct).toFixed(1)}% from your $${costBasis.toFixed(2)} cost basis, past your ${stopLossPct}% stop-loss threshold.`,
    });
  }
  if (targetSellPrice && ind.price >= targetSellPrice) {
    flags.push({
      type: "target_sell",
      reason: `Price $${ind.price.toFixed(2)} has reached your target sell price of $${targetSellPrice.toFixed(2)}.`,
    });
  }
  return flags;
}

export interface RankedCandidate {
  symbol: string;
  price: number;
  score: number;
  flags: SignalFlag[];
  suggestedAllocation: number;
}

/**
 * Ranks BUY candidates by how many bullish conditions are currently true, then
 * splits available cash roughly evenly across the top candidates that have at
 * least one active signal — capped so no single position gets more than 25% of
 * the cash being allocated, as a basic diversification guardrail.
 */
export function rankAndAllocate(
  candidates: Array<{ symbol: string; price: number; flags: SignalFlag[] }>,
  availableCash: number,
  maxPositions: number = 5
): RankedCandidate[] {
  const withSignal = candidates
    .filter((c) => c.flags.length > 0)
    .map((c) => ({ ...c, score: c.flags.length }))
    .sort((a, b) => b.score - a.score)
    .slice(0, maxPositions);

  if (withSignal.length === 0 || availableCash <= 0) {
    return withSignal.map((c) => ({ ...c, suggestedAllocation: 0 }));
  }

  const maxPerPosition = availableCash * 0.25;
  const evenSplit = availableCash / withSignal.length;
  const perPosition = Math.min(evenSplit, maxPerPosition);

  return withSignal.map((c) => ({ ...c, suggestedAllocation: Math.round(perPosition * 100) / 100 }));
}
