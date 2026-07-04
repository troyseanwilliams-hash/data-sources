/**
 * Rule-based BUY/SELL signal engine.
 *
 * IMPORTANT: everything here is a transparent, editable technical-indicator rule —
 * not investment advice. Signals are informational flags based on price history
 * (SMA crossovers, RSI, MACD, Bollinger Bands, volume, ATR, and a trend-strength
 * filter) plus simple % thresholds off cost basis / a user-set target price. No AI
 * judgment, no black box — every flag's `reason` spells out the exact numbers behind
 * it. Users are responsible for their own investment decisions; this never places
 * trades.
 *
 * Each indicator family (MACD, Bollinger, Volume, ATR stop, ADX filter) can be
 * individually enabled/disabled per user via SignalSettings, in addition to the
 * always-on SMA-crossover + RSI + %-threshold rules from the original release.
 */

import { sma, rsi, goldenCross, deathCross, pctChange, macd, bollingerBands, volumeSpike, atrTrailingStop, adx, type OhlcBar } from "./technicalIndicators";
import type { SignalSettings } from "@shared/schema";

export interface Bar {
  close: number;
  high: number;
  low: number;
  volume: number;
}

export interface Indicators {
  price: number;
  smaShort: number | null;
  smaLong: number | null;
  rsiValue: number | null;
  goldenCrossNow: boolean;
  deathCrossNow: boolean;
  trendStrength: number | null; // ADX-style reading, 0-100
  trendingEnough: boolean; // trendStrength >= adxThreshold (or filter disabled / not enough data)
  macdHistogram: number | null;
  macdPrevHistogram: number | null;
  macdBullishCross: boolean;
  macdBearishCross: boolean;
  bollinger: { middle: number | null; upper: number | null; lower: number | null };
  touchedLowerBand: boolean;
  touchedUpperBand: boolean;
  volumeSpikeNow: boolean;
  atrStopLevel: number | null;
}

export type SignalSettingsShape = Pick<
  SignalSettings,
  | "smaShortPeriod" | "smaLongPeriod" | "rsiPeriod" | "rsiOverbought" | "rsiOversold"
  | "trimGainPct" | "stopLossPct" | "emailNotifications"
  | "macdEnabled" | "macdFastPeriod" | "macdSlowPeriod" | "macdSignalPeriod"
  | "bollingerEnabled" | "bollingerPeriod" | "bollingerStdDev"
  | "volumeConfirmationEnabled" | "volumeSpikeMultiplier"
  | "atrStopEnabled" | "atrPeriod" | "atrMultiplier"
  | "adxFilterEnabled" | "adxPeriod" | "adxThreshold"
>;

export interface SignalFlag {
  type: "buy" | "sell" | "trim" | "stop_loss" | "target_buy" | "target_sell";
  reason: string;
}

export const DEFAULT_SIGNAL_SETTINGS: SignalSettingsShape = {
  smaShortPeriod: 50,
  smaLongPeriod: 200,
  rsiPeriod: 14,
  rsiOverbought: "70" as any,
  rsiOversold: "30" as any,
  trimGainPct: "25" as any,
  stopLossPct: "15" as any,
  emailNotifications: true,
  macdEnabled: true,
  macdFastPeriod: 12,
  macdSlowPeriod: 26,
  macdSignalPeriod: 9,
  bollingerEnabled: true,
  bollingerPeriod: 20,
  bollingerStdDev: "2" as any,
  volumeConfirmationEnabled: true,
  volumeSpikeMultiplier: "1.5" as any,
  atrStopEnabled: true,
  atrPeriod: 14,
  atrMultiplier: "2.5" as any,
  adxFilterEnabled: true,
  adxPeriod: 14,
  adxThreshold: "20" as any,
};

/** Computes every indicator up front from a symbol's OHLCV bar history, once per evaluation. */
export function computeIndicators(bars: Bar[], currentPrice: number, settings: SignalSettingsShape): Indicators {
  const closes = bars.map((b) => b.close);
  const volumes = bars.map((b) => b.volume);
  const ohlc: OhlcBar[] = bars.map((b) => ({ high: b.high, low: b.low, close: b.close }));

  const adxThreshold = Number(settings.adxThreshold);
  const trendStrength = settings.adxFilterEnabled ? adx(ohlc, settings.adxPeriod) : null;
  // If the filter is off, or there isn't enough history to judge trend strength yet,
  // don't suppress anything — fail open rather than silently hiding signals.
  const trendingEnough = !settings.adxFilterEnabled || trendStrength === null || trendStrength >= adxThreshold;

  const macdResult = settings.macdEnabled
    ? macd(closes, settings.macdFastPeriod, settings.macdSlowPeriod, settings.macdSignalPeriod)
    : { macd: null, signal: null, histogram: null, prevHistogram: null };
  const macdBullishCross =
    macdResult.histogram !== null && macdResult.prevHistogram !== null && macdResult.prevHistogram <= 0 && macdResult.histogram > 0;
  const macdBearishCross =
    macdResult.histogram !== null && macdResult.prevHistogram !== null && macdResult.prevHistogram >= 0 && macdResult.histogram < 0;

  const bollinger = settings.bollingerEnabled
    ? bollingerBands(closes, settings.bollingerPeriod, Number(settings.bollingerStdDev))
    : { middle: null, upper: null, lower: null };
  const touchedLowerBand = bollinger.lower !== null && currentPrice <= bollinger.lower;
  const touchedUpperBand = bollinger.upper !== null && currentPrice >= bollinger.upper;

  const volumeSpikeNow = settings.volumeConfirmationEnabled ? volumeSpike(volumes, 20, Number(settings.volumeSpikeMultiplier)) : false;

  const atrStopLevel = settings.atrStopEnabled ? atrTrailingStop(ohlc, settings.atrPeriod, Number(settings.atrMultiplier)) : null;

  return {
    price: currentPrice,
    smaShort: sma(closes, settings.smaShortPeriod),
    smaLong: sma(closes, settings.smaLongPeriod),
    rsiValue: rsi(closes, settings.rsiPeriod),
    goldenCrossNow: goldenCross(closes, settings.smaShortPeriod, settings.smaLongPeriod),
    deathCrossNow: deathCross(closes, settings.smaShortPeriod, settings.smaLongPeriod),
    trendStrength,
    trendingEnough,
    macdHistogram: macdResult.histogram,
    macdPrevHistogram: macdResult.prevHistogram,
    macdBullishCross,
    macdBearishCross,
    bollinger,
    touchedLowerBand,
    touchedUpperBand,
    volumeSpikeNow,
    atrStopLevel,
  };
}

/** BUY-side signals for a watchlist candidate (or any symbol you don't yet own). */
export function evaluateCandidateSignals(
  ind: Indicators,
  settings: SignalSettingsShape,
  targetBuyPrice?: number | null
): SignalFlag[] {
  const flags: SignalFlag[] = [];
  const rsiOversold = Number(settings.rsiOversold);
  let bullishFired = false;

  // SMA crossover — suppressed by the ADX-style trend filter in choppy/sideways markets,
  // since a golden cross is far less reliable when there's no real trend underway.
  if (ind.goldenCrossNow && ind.trendingEnough) {
    flags.push({
      type: "buy",
      reason: `Golden cross: ${settings.smaShortPeriod}-day SMA ($${ind.smaShort?.toFixed(2)}) just crossed above the ${settings.smaLongPeriod}-day SMA ($${ind.smaLong?.toFixed(2)}) — a classic bullish trend-change signal.`
        + (ind.trendStrength !== null ? ` Trend strength (ADX-style): ${ind.trendStrength.toFixed(0)}.` : ""),
    });
    bullishFired = true;
  }
  if (ind.rsiValue !== null && ind.rsiValue <= rsiOversold) {
    flags.push({
      type: "buy",
      reason: `RSI(${settings.rsiPeriod}) is ${ind.rsiValue.toFixed(1)}, at or below your oversold threshold of ${rsiOversold} — historically a point where a bounce is more likely.`,
    });
    bullishFired = true;
  }
  if (settings.macdEnabled && ind.macdBullishCross) {
    flags.push({
      type: "buy",
      reason: `MACD bullish crossover: the MACD line just crossed above its signal line (histogram ${ind.macdHistogram?.toFixed(3)}) — momentum is turning up.`,
    });
    bullishFired = true;
  }
  if (settings.bollingerEnabled && ind.touchedLowerBand) {
    flags.push({
      type: "buy",
      reason: `Price $${ind.price.toFixed(2)} is at or below the lower Bollinger Band ($${ind.bollinger.lower?.toFixed(2)}) — statistically stretched to the downside relative to its ${settings.bollingerPeriod}-day range.`,
    });
    bullishFired = true;
  }
  if (bullishFired && ind.volumeSpikeNow) {
    flags.push({
      type: "buy",
      reason: `Volume confirmation: today's volume is at least ${settings.volumeSpikeMultiplier}x the 20-day average — today's move has real participation behind it, not just noise.`,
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
  settings: SignalSettingsShape,
  costBasis: number,
  targetSellPrice?: number | null
): SignalFlag[] {
  const flags: SignalFlag[] = [];
  const rsiOverbought = Number(settings.rsiOverbought);
  const trimGainPct = Number(settings.trimGainPct);
  const stopLossPct = Number(settings.stopLossPct);
  const gainPct = pctChange(ind.price, costBasis);
  let bearishFired = false;

  // SMA crossover — suppressed by the ADX-style trend filter, same reasoning as the buy side.
  if (ind.deathCrossNow && ind.trendingEnough) {
    flags.push({
      type: "sell",
      reason: `Death cross: ${settings.smaShortPeriod}-day SMA ($${ind.smaShort?.toFixed(2)}) just crossed below the ${settings.smaLongPeriod}-day SMA ($${ind.smaLong?.toFixed(2)}) — a classic bearish trend-change signal.`
        + (ind.trendStrength !== null ? ` Trend strength (ADX-style): ${ind.trendStrength.toFixed(0)}.` : ""),
    });
    bearishFired = true;
  }
  if (ind.rsiValue !== null && ind.rsiValue >= rsiOverbought) {
    flags.push({
      type: "sell",
      reason: `RSI(${settings.rsiPeriod}) is ${ind.rsiValue.toFixed(1)}, at or above your overbought threshold of ${rsiOverbought} — historically a point where a pullback is more likely.`,
    });
    bearishFired = true;
  }
  if (settings.macdEnabled && ind.macdBearishCross) {
    flags.push({
      type: "sell",
      reason: `MACD bearish crossover: the MACD line just crossed below its signal line (histogram ${ind.macdHistogram?.toFixed(3)}) — momentum is turning down.`,
    });
    bearishFired = true;
  }
  if (settings.bollingerEnabled && ind.touchedUpperBand) {
    flags.push({
      type: "trim",
      reason: `Price $${ind.price.toFixed(2)} is at or above the upper Bollinger Band ($${ind.bollinger.upper?.toFixed(2)}) — statistically stretched to the upside relative to its ${settings.bollingerPeriod}-day range, consider trimming.`,
    });
    bearishFired = true;
  }
  if (bearishFired && ind.volumeSpikeNow) {
    flags.push({
      type: "sell",
      reason: `Volume confirmation: today's volume is at least ${settings.volumeSpikeMultiplier}x the 20-day average — today's move has real participation behind it, not just noise.`,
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
  if (settings.atrStopEnabled && ind.atrStopLevel !== null && ind.price <= ind.atrStopLevel) {
    flags.push({
      type: "stop_loss",
      reason: `Price $${ind.price.toFixed(2)} has fallen through the ATR-based trailing stop of $${ind.atrStopLevel.toFixed(2)} (${settings.atrMultiplier}x ${settings.atrPeriod}-day average volatility below its recent high) — a volatility-adjusted stop-loss level.`,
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
 * the cash being allocated, as a basic diversification guardrail. With more
 * indicator families now contributing flags, a candidate confirmed by several
 * independent signals (e.g. golden cross + volume + MACD) naturally outranks
 * one with a single weak signal.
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
