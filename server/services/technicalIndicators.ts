/**
 * Pure, transparent technical-indicator math — no black-box scoring. Every function
 * here takes plain numeric input and returns a plain numeric (or null when there isn't
 * enough history to compute it), so results can be shown to the user alongside the
 * exact formula that produced them.
 */

/** Simple moving average of the last `period` closes. Null if not enough data. */
export function sma(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  const slice = closes.slice(closes.length - period);
  return slice.reduce((sum, c) => sum + c, 0) / period;
}

/** Full SMA series (same length as `closes`, with nulls for the warm-up period). */
export function smaSeries(closes: number[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let i = 0; i < closes.length; i++) {
    out.push(sma(closes.slice(0, i + 1), period));
  }
  return out;
}

/**
 * Wilder's RSI (Relative Strength Index) over `period` days (default 14).
 * Returns null if not enough data. 0-100 scale; conventionally >70 = overbought,
 * <30 = oversold.
 */
export function rsi(closes: number[], period: number = 14): number | null {
  if (closes.length < period + 1) return null;

  let gains = 0;
  let losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/** True if the short SMA crossed from below to above the long SMA on the most recent day. */
export function goldenCross(closes: number[], shortPeriod: number, longPeriod: number): boolean {
  if (closes.length < longPeriod + 1) return false;
  const shortNow = sma(closes, shortPeriod);
  const longNow = sma(closes, longPeriod);
  const shortPrev = sma(closes.slice(0, -1), shortPeriod);
  const longPrev = sma(closes.slice(0, -1), longPeriod);
  if (shortNow === null || longNow === null || shortPrev === null || longPrev === null) return false;
  return shortPrev <= longPrev && shortNow > longNow;
}

/** True if the short SMA crossed from above to below the long SMA on the most recent day. */
export function deathCross(closes: number[], shortPeriod: number, longPeriod: number): boolean {
  if (closes.length < longPeriod + 1) return false;
  const shortNow = sma(closes, shortPeriod);
  const longNow = sma(closes, longPeriod);
  const shortPrev = sma(closes.slice(0, -1), shortPeriod);
  const longPrev = sma(closes.slice(0, -1), longPeriod);
  if (shortNow === null || longNow === null || shortPrev === null || longPrev === null) return false;
  return shortPrev >= longPrev && shortNow < longNow;
}

/** Percent change from `basis` (e.g. cost basis or a target price) to `current`. */
export function pctChange(current: number, basis: number): number {
  if (basis <= 0) return 0;
  return ((current - basis) / basis) * 100;
}

// ─── MACD ─────────────────────────────────────────────────────────────────────

/**
 * Exponential moving average series. Seeded with a plain SMA over the first
 * `period` closes (standard convention), then recursed forward. Nulls for the
 * warm-up period where there isn't enough data yet.
 */
export function emaSeries(closes: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(closes.length).fill(null);
  if (closes.length < period) return out;
  const k = 2 / (period + 1);
  let prevEma = closes.slice(0, period).reduce((sum, c) => sum + c, 0) / period;
  out[period - 1] = prevEma;
  for (let i = period; i < closes.length; i++) {
    prevEma = closes[i] * k + prevEma * (1 - k);
    out[i] = prevEma;
  }
  return out;
}

/** Latest EMA value, or null if not enough data. */
export function ema(closes: number[], period: number): number | null {
  const series = emaSeries(closes, period);
  return series[series.length - 1];
}

export interface MacdResult {
  macd: number | null;
  signal: number | null;
  histogram: number | null;
  /** Yesterday's histogram value — compare against `histogram` to detect a crossover. */
  prevHistogram: number | null;
}

/**
 * MACD (Moving Average Convergence Divergence): fast EMA minus slow EMA, plus a
 * signal line (EMA of the MACD line itself). A bullish crossover is
 * prevHistogram <= 0 followed by histogram > 0 (MACD just crossed above signal);
 * a bearish crossover is the mirror image.
 */
export function macd(closes: number[], fastPeriod = 12, slowPeriod = 26, signalPeriod = 9): MacdResult {
  const empty: MacdResult = { macd: null, signal: null, histogram: null, prevHistogram: null };
  if (closes.length < slowPeriod + signalPeriod) return empty;

  const fastSeries = emaSeries(closes, fastPeriod);
  const slowSeries = emaSeries(closes, slowPeriod);
  const macdSeries: (number | null)[] = closes.map((_, i) => {
    const f = fastSeries[i];
    const s = slowSeries[i];
    return f !== null && s !== null ? f - s : null;
  });

  const firstValid = macdSeries.findIndex((v) => v !== null);
  if (firstValid === -1) return empty;
  const macdValues = macdSeries.slice(firstValid) as number[];
  if (macdValues.length < signalPeriod + 1) return empty;

  const signalSeries = emaSeries(macdValues, signalPeriod);
  const lastMacd = macdValues[macdValues.length - 1];
  const prevMacd = macdValues[macdValues.length - 2];
  const lastSignal = signalSeries[signalSeries.length - 1];
  const prevSignal = signalSeries[signalSeries.length - 2];

  const histogram = lastSignal !== null ? lastMacd - lastSignal : null;
  const prevHistogram = prevSignal !== null && prevSignal !== undefined ? prevMacd - prevSignal : null;

  return { macd: lastMacd, signal: lastSignal, histogram, prevHistogram };
}

// ─── Bollinger Bands ──────────────────────────────────────────────────────────

/** Population standard deviation of the last `period` values. Null if not enough data. */
export function stdev(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const slice = values.slice(values.length - period);
  const mean = slice.reduce((sum, v) => sum + v, 0) / period;
  const variance = slice.reduce((sum, v) => sum + (v - mean) ** 2, 0) / period;
  return Math.sqrt(variance);
}

export interface BollingerBands {
  middle: number | null;
  upper: number | null;
  lower: number | null;
}

/** Bollinger Bands: SMA(period) middle band, +/- `multiplier` standard deviations. */
export function bollingerBands(closes: number[], period = 20, multiplier = 2): BollingerBands {
  const middle = sma(closes, period);
  const sd = stdev(closes, period);
  if (middle === null || sd === null) return { middle: null, upper: null, lower: null };
  return { middle, upper: middle + multiplier * sd, lower: middle - multiplier * sd };
}

// ─── Volume ───────────────────────────────────────────────────────────────────

/**
 * True if the most recent day's volume is at least `multiplier`x the average
 * of the prior `period` days — used as a confirmation filter (a price move on
 * unusually heavy volume is more likely to be meaningful than the same move on
 * thin volume).
 */
export function volumeSpike(volumes: number[], period = 20, multiplier = 1.5): boolean {
  if (volumes.length < period + 1) return false;
  const today = volumes[volumes.length - 1];
  const priorAvg = sma(volumes.slice(0, -1), period);
  if (priorAvg === null || priorAvg <= 0) return false;
  return today >= priorAvg * multiplier;
}

/** On-Balance Volume series: cumulative volume, added on up days, subtracted on down days. */
export function obvSeries(closes: number[], volumes: number[]): number[] {
  const out: number[] = [0];
  for (let i = 1; i < closes.length; i++) {
    const prevObv = out[i - 1];
    if (closes[i] > closes[i - 1]) out.push(prevObv + (volumes[i] || 0));
    else if (closes[i] < closes[i - 1]) out.push(prevObv - (volumes[i] || 0));
    else out.push(prevObv);
  }
  return out;
}

/**
 * Direction of On-Balance Volume over the trailing `lookback` days, as a simple
 * confirmation signal: OBV rising alongside price = healthy trend; OBV diverging
 * from price = a warning sign the move isn't backed by real participation.
 */
export function obvTrend(closes: number[], volumes: number[], lookback = 20): "rising" | "falling" | "flat" {
  const series = obvSeries(closes, volumes);
  if (series.length < lookback + 1) return "flat";
  const now = series[series.length - 1];
  const before = series[series.length - 1 - lookback];
  const diff = now - before;
  const scale = Math.max(1, Math.abs(before));
  if (diff / scale > 0.02) return "rising";
  if (diff / scale < -0.02) return "falling";
  return "flat";
}

// ─── ATR / trend strength (ADX-style) ────────────────────────────────────────

export interface OhlcBar {
  high: number;
  low: number;
  close: number;
}

/** True Range series: the widest of today's range vs. yesterday's close. */
export function trueRangeSeries(bars: OhlcBar[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    if (i === 0) {
      out.push(bars[i].high - bars[i].low);
      continue;
    }
    const prevClose = bars[i - 1].close;
    out.push(
      Math.max(bars[i].high - bars[i].low, Math.abs(bars[i].high - prevClose), Math.abs(bars[i].low - prevClose))
    );
  }
  return out;
}

/** Average True Range over `period` days — a volatility measure, in price units. */
export function atr(bars: OhlcBar[], period = 14): number | null {
  if (bars.length < period + 1) return null;
  const trSeries = trueRangeSeries(bars);
  const slice = trSeries.slice(trSeries.length - period);
  return slice.reduce((sum, v) => sum + v, 0) / period;
}

/**
 * Volatility-adjusted trailing stop: the highest high over the trailing
 * `lookback` days, minus `multiplier`x ATR. Adapts to each stock's own
 * volatility instead of using one flat % for every symbol.
 */
export function atrTrailingStop(bars: OhlcBar[], period = 14, multiplier = 2.5, lookback = 50): number | null {
  const currentAtr = atr(bars, period);
  if (currentAtr === null) return null;
  const window = bars.slice(-Math.min(lookback, bars.length));
  const highestHigh = Math.max(...window.map((b) => b.high));
  return highestHigh - currentAtr * multiplier;
}

/**
 * Trend-strength reading in the spirit of ADX (0-100; conventionally >25 =
 * trending, <20 = choppy/sideways). This is a single-period +DI/-DI/DX
 * calculation rather than the fully Wilder-smoothed multi-period ADX from the
 * original textbook formula — a deliberate simplification to keep this
 * transparent and easy to reason about, same as the RSI implementation above.
 * Used as a filter to suppress crossover-based signals when the market isn't
 * trending strongly enough for a crossover to be meaningful.
 */
export function adx(bars: OhlcBar[], period = 14): number | null {
  if (bars.length < period + 1) return null;
  const plusDM: number[] = [];
  const minusDM: number[] = [];
  const tr: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const upMove = bars[i].high - bars[i - 1].high;
    const downMove = bars[i - 1].low - bars[i].low;
    plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
    tr.push(
      Math.max(
        bars[i].high - bars[i].low,
        Math.abs(bars[i].high - bars[i - 1].close),
        Math.abs(bars[i].low - bars[i - 1].close)
      )
    );
  }
  const take = (arr: number[]) => arr.slice(arr.length - period).reduce((sum, v) => sum + v, 0);
  const trSum = take(tr);
  if (trSum === 0) return null;
  const plusDI = 100 * (take(plusDM) / trSum);
  const minusDI = 100 * (take(minusDM) / trSum);
  const diSum = plusDI + minusDI;
  if (diSum === 0) return 0;
  return (100 * Math.abs(plusDI - minusDI)) / diSum;
}
